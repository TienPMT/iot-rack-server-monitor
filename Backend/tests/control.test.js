const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_control',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../app');
const RuleConfig = require('../models/RuleConfig');
const LatencySample = require('../models/LatencySample');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { createUserWithToken } = require('./testUsers');
const { setControlClient, resetControlCache, publishControl, createControlPublisher } = require('../services/controlPublisher');
const { validateControl } = require('../utils/controlValidator');

// verifyToken tra user trong DB: mỗi vai trò một user thật, admin tên admin1 để kiểm tra actor.
const ADMIN_NAME = 'admin1';
const tokens = {};
let adminUser;

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await RuleConfig.init();
    await User.deleteMany({});
    const admin = await createUserWithToken({ role: 'admin', username: ADMIN_NAME });
    adminUser = admin.user;
    tokens.admin = admin.token;
    tokens.user = (await createUserWithToken({ role: 'user' })).token;
});
test.after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
});
test.afterEach(async () => {
    await RuleConfig.deleteMany({});
    await LatencySample.deleteMany({});
    await AuditLog.deleteMany({});
    setControlClient(null);
    resetControlCache();
});

const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/control`;
};

const token = (role) => tokens[role];
const post = (url, role, body, contentType = 'application/json') => fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token(role)}`, 'Content-Type': contentType },
    body: typeof body === 'string' ? body : JSON.stringify(body)
});

const setMode = (mode) => RuleConfig.create({ mode });
const fakeClient = () => {
    const published = [];
    return {
        published,
        publish: (topic, payload, options, cb) => { published.push({ topic, payload: JSON.parse(payload), options }); cb(null); }
    };
};

test('validateControl accepts fan and alarm values', () => {
    assert.deepEqual(validateControl({ fan: 'ON', alarm: 'OFF' }), { errors: [], value: { fan: 'ON', alarm: 'OFF' } });
});

test('validateControl rejects power and lowercase values', () => {
    assert.equal(validateControl({ power: 'OFF' }).errors.length, 1);
    assert.equal(validateControl({ fan: 'on' }).errors.length, 1);
});

test('POST /control returns 401 without token', async (t) => {
    const url = await start(t);
    assert.equal((await fetch(url, { method: 'POST' })).status, 401);
});

test('POST /control returns 403 for a normal user', async (t) => {
    const url = await start(t);
    assert.equal((await post(url, 'user', { fan: 'ON' })).status, 403);
});

test('POST /control returns 400 for an empty body', async (t) => {
    const url = await start(t);
    const res = await post(url, 'admin', {});
    assert.equal(res.status, 400);
    assert.ok(Array.isArray((await res.json()).errors));
});

test('POST /control returns 400 for a bad value', async (t) => {
    const url = await start(t);
    assert.equal((await post(url, 'admin', { fan: 'MAYBE' })).status, 400);
});

test('POST /control returns 400 for an unknown field', async (t) => {
    const url = await start(t);
    assert.equal((await post(url, 'admin', { fan: 'ON', power: 'OFF' })).status, 400);
});

test('POST /control returns 400 for a non-JSON body', async (t) => {
    const url = await start(t);
    assert.equal((await post(url, 'admin', 'fan=ON', 'text/plain')).status, 400);
});

test('POST /control returns 409 in auto mode and publishes nothing', async (t) => {
    const url = await start(t);
    const client = fakeClient();
    setControlClient(client);
    await setMode('auto');

    const res = await post(url, 'admin', { fan: 'ON' });

    assert.equal(res.status, 409);
    assert.ok((await res.json()).message);
    assert.equal(client.published.length, 0);
});

test('POST /control publishes merged commands with source manual in manual mode', async (t) => {
    const url = await start(t);
    const client = fakeClient();
    setControlClient(client);
    await setMode('manual');

    const first = await post(url, 'admin', { fan: 'ON', alarm: 'OFF' });
    const firstBody = await first.json();
    const second = await post(url, 'admin', { alarm: 'ON' });
    const secondBody = await second.json();

    assert.equal(first.status, 200);
    assert.deepEqual(firstBody.commands, { fan: 'ON', alarm: 'OFF', power: 'ON' });
    assert.equal(second.status, 200);
    assert.deepEqual(secondBody.commands, { fan: 'ON', alarm: 'ON', power: 'ON' });
    assert.equal(client.published.length, 2);
    assert.equal(client.published[1].topic, 'rack01/control');
    assert.equal(client.published[1].payload.cmd_id, secondBody.cmd_id);
    assert.equal(client.published[1].payload.fan, 'ON');
});

test('POST /control requires both fields when nothing was sent since restart', async (t) => {
    const url = await start(t);
    const client = fakeClient();
    setControlClient(client);
    await setMode('manual');

    const res = await post(url, 'admin', { fan: 'ON' });

    assert.equal(res.status, 400);
    assert.equal(client.published.length, 0);
});

test('POST /control returns 503 when the publish fails immediately', async (t) => {
    const url = await start(t);
    setControlClient({ publish: (topic, body, opts, cb) => cb(new Error('down')) });
    await setMode('manual');

    const res = await post(url, 'admin', { fan: 'ON', alarm: 'OFF' });

    assert.equal(res.status, 503);
});

test('POST /control returns 503 when MQTT is not connected', async (t) => {
    const url = await start(t);
    await setMode('manual');

    const res = await post(url, 'admin', { fan: 'ON' });

    assert.equal(res.status, 503);
    assert.ok((await res.json()).message);
});

// ---- GET /control/last ----
const getLast = (url, role) => fetch(`${url}/last`, role ? { headers: { Authorization: `Bearer ${token(role)}` } } : {});

test('getLastSent keeps the source and sent_at of the last published command', () => {
    const { publishControl: publish, getLastSent } = createControlPublisher(() => fakeClient(), {
        now: () => 5000, newId: () => 'id-1'
    });

    publish({ fan: 'ON', alarm: 'OFF' }, 'manual');

    assert.deepEqual(getLastSent(), {
        commands: { fan: 'ON', alarm: 'OFF', power: 'ON' }, cmd_id: 'id-1', sent_at: 5000, source: 'manual'
    });
});

test('GET /control/last returns 401 without token', async (t) => {
    const url = await start(t);

    const res = await getLast(url);

    assert.equal(res.status, 401);
});

const EMPTY_LAST = { commands: null, cmd_id: null, sent_at: null, source: null, acked_at: null, actor: null };
const ALL_ON = { fan: 'ON', alarm: 'ON', power: 'ON' };
const ALL_OFF = { fan: 'OFF', alarm: 'OFF', power: 'OFF' };

// recordSent chạy nền (không await trong publisher): chờ bản ghi xuất hiện, giới hạn số vòng để test không treo.
const MAX_POLLS = 200;
const waitForSample = async (filter) => {
    for (let i = 0; i < MAX_POLLS; i++) {
        const sample = await LatencySample.findOne(filter).lean();
        if (sample) return sample;
        await new Promise((resolve) => setImmediate(resolve));
    }
    throw new Error('sample not stored');
};

test('GET /control/last returns the null shape when no command is stored', async (t) => {
    const url = await start(t);

    const res = await getLast(url, 'user');

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), EMPTY_LAST);
});

test('GET /control/last ignores old samples stored without commands', async (t) => {
    const url = await start(t);
    await LatencySample.create({ cmd_id: 'old', source: 'auto', sent_at: 1000 });

    const res = await getLast(url, 'user');

    assert.deepEqual(await res.json(), EMPTY_LAST);
});

test('GET /control/last returns the newest stored command with ack time and actor', async (t) => {
    const url = await start(t);
    await LatencySample.create([
        { cmd_id: 'c1', source: 'auto', sent_at: 1000, commands: ALL_OFF },
        { cmd_id: 'c2', source: 'manual', sent_at: 2000, acked_at: 2100, latency_ms: 100, commands: ALL_ON, actor: 'admin1' }
    ]);

    const res = await getLast(url, 'user');

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
        commands: ALL_ON, cmd_id: 'c2', sent_at: 2000, source: 'manual', acked_at: 2100, actor: 'admin1'
    });
});

test('GET /control/last returns null acked_at for a command not acked yet', async (t) => {
    const url = await start(t);
    await LatencySample.create({ cmd_id: 'c3', source: 'auto', sent_at: 1000, commands: ALL_OFF });

    const body = await (await getLast(url, 'user')).json();

    assert.equal(body.acked_at, null);
    assert.equal(body.actor, null);
});

test('GET /control/last returns the last auto command published to a normal user', async (t) => {
    const url = await start(t);
    setControlClient(fakeClient());
    publishControl({ fan: 'ON', alarm: 'ON', power: 'OFF' }, 'auto');
    await waitForSample({ source: 'auto' });

    const res = await getLast(url, 'user');
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(body.commands, { fan: 'ON', alarm: 'ON', power: 'OFF' });
    assert.equal(body.source, 'auto');
    assert.equal(body.actor, null);
    assert.equal(typeof body.cmd_id, 'string');
    assert.equal(typeof body.sent_at, 'number');
});

test('POST /control stores the manual command with the username of the logged-in admin', async (t) => {
    const url = await start(t);
    setControlClient(fakeClient());
    await setMode('manual');

    const res = await post(url, 'admin', { fan: 'ON', alarm: 'OFF' });
    const { cmd_id: cmdId } = await res.json();
    const sample = await waitForSample({ cmd_id: cmdId });

    assert.equal(sample.source, 'manual');
    assert.equal(sample.actor, 'admin1');
    assert.deepEqual(sample.commands, { fan: 'ON', alarm: 'OFF', power: 'ON' });
});

test('POST /control takes the actor from the database for an old token without username', async (t) => {
    const url = await start(t);
    setControlClient(fakeClient());
    await setMode('manual');
    const oldToken = jwt.sign({ userId: adminUser._id, role: 'admin' }, process.env.JWT_SECRET);

    const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${oldToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fan: 'ON', alarm: 'OFF' })
    });
    const sample = await waitForSample({ cmd_id: (await res.json()).cmd_id });

    assert.equal(sample.actor, ADMIN_NAME);
});

test('POST /control writes a control.manual audit entry with the commands', async (t) => {
    const url = await start(t);
    setControlClient(fakeClient());
    await setMode('manual');

    const { cmd_id: cmdId } = await (await post(url, 'admin', { fan: 'ON', alarm: 'OFF' })).json();
    const entries = await AuditLog.find({ action: 'control.manual' }).lean();

    assert.equal(entries.length, 1);
    assert.equal(entries[0].actor, ADMIN_NAME);
    assert.equal(entries[0].target, cmdId);
    assert.deepEqual(entries[0].detail, { fan: 'ON', alarm: 'OFF', power: 'ON' });
});

test('POST /control writes no audit entry when the command equals the last one sent', async (t) => {
    const url = await start(t);
    setControlClient(fakeClient());
    await setMode('manual');
    await post(url, 'admin', { fan: 'ON', alarm: 'OFF' });

    const repeat = await post(url, 'admin', { fan: 'ON', alarm: 'OFF' });

    assert.equal(repeat.status, 200);
    assert.equal(await AuditLog.countDocuments({ action: 'control.manual' }), 1);
});

test('POST /control writes no audit entry when it is rejected', async (t) => {
    const url = await start(t);
    await setMode('auto');

    assert.equal((await post(url, 'admin', { fan: 'ON', alarm: 'OFF' })).status, 409);
    assert.equal(await AuditLog.countDocuments(), 0);
});

// ---- GET /control/history ----
const getHistory = (url, role, query = '') => fetch(`${url}/history${query}`, role ? { headers: { Authorization: `Bearer ${token(role)}` } } : {});

const seedCommands = (count) => LatencySample.create(Array.from({ length: count }, (_, i) => ({
    cmd_id: `h${i + 1}`, source: 'auto', sent_at: (i + 1) * 1000, commands: ALL_OFF
})));

test('GET /control/history returns 401 without token', async (t) => {
    const url = await start(t);

    assert.equal((await getHistory(url)).status, 401);
});

test('GET /control/history returns 403 for a normal user', async (t) => {
    const url = await start(t);

    assert.equal((await getHistory(url, 'user')).status, 403);
});

test('GET /control/history returns an empty page when nothing is stored', async (t) => {
    const url = await start(t);

    const res = await getHistory(url, 'admin');

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { items: [], page: 1, limit: 20, total: 0 });
});

test('GET /control/history lists commands newest first with all fields', async (t) => {
    const url = await start(t);
    await LatencySample.create([
        { cmd_id: 'a', source: 'auto', sent_at: 1000, commands: ALL_OFF },
        { cmd_id: 'b', source: 'manual', sent_at: 2000, acked_at: 2050, latency_ms: 50, commands: ALL_ON, actor: 'admin1' },
        { cmd_id: 'legacy', source: 'auto', sent_at: 3000 }
    ]);

    const body = await (await getHistory(url, 'admin')).json();

    assert.equal(body.total, 2);
    assert.deepEqual(body.items, [
        { cmd_id: 'b', commands: ALL_ON, source: 'manual', actor: 'admin1', sent_at: 2000, acked_at: 2050, latency_ms: 50 },
        { cmd_id: 'a', commands: ALL_OFF, source: 'auto', actor: null, sent_at: 1000, acked_at: null, latency_ms: null }
    ]);
});

test('GET /control/history paginates with page and limit', async (t) => {
    const url = await start(t);
    await seedCommands(5);

    const body = await (await getHistory(url, 'admin', '?page=2&limit=2')).json();

    assert.deepEqual(body.items.map((i) => i.cmd_id), ['h3', 'h2']);
    assert.equal(body.page, 2);
    assert.equal(body.limit, 2);
    assert.equal(body.total, 5);
});

test('GET /control/history returns an empty list past the last page', async (t) => {
    const url = await start(t);
    await seedCommands(2);

    const body = await (await getHistory(url, 'admin', '?page=3&limit=2')).json();

    assert.deepEqual(body.items, []);
    assert.equal(body.total, 2);
});

test('GET /control/history accepts the maximum limit of 100', async (t) => {
    const url = await start(t);

    assert.equal((await getHistory(url, 'admin', '?limit=100')).status, 200);
});

for (const query of ['?limit=101', '?limit=0', '?page=0', '?page=-1', '?page=abc', '?limit=1.5', '?page=1&page=2']) {
    test(`GET /control/history returns 400 for ${query}`, async (t) => {
        const url = await start(t);

        const res = await getHistory(url, 'admin', query);

        assert.equal(res.status, 400);
        assert.ok((await res.json()).message);
    });
}

const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_latency',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const User = require('../models/User');
const { createUserWithToken } = require('./testUsers');
const app = require('../app');
const LatencySample = require('../models/LatencySample');
const { computeLatencyStats } = require('../utils/latencyStats');
const { createControlPublisher, CONTROL_TOPIC } = require('../services/controlPublisher');
const { recordAck, recordSent } = require('../services/latencyService');

test.before(async () => { await mongoose.connect(process.env.MONGO_URI); });
test.after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
});
test.afterEach(async () => { await LatencySample.deleteMany({}); });

// ---- thống kê thuần ----
test('stats of empty list has count 0 and null metrics', () => {
    assert.deepEqual(computeLatencyStats([]), { count: 0, avg: null, p50: null, p95: null, max: null });
});

test('stats of one sample equals that sample', () => {
    assert.deepEqual(computeLatencyStats([120]), { count: 1, avg: 120, p50: 120, p95: 120, max: 120 });
});

test('stats compute nearest-rank percentiles on unsorted input without mutating it', () => {
    const input = Array.from({ length: 20 }, (_, i) => (20 - i) * 10); // 200..10
    const stats = computeLatencyStats(input);
    assert.deepEqual(stats, { count: 20, avg: 105, p50: 100, p95: 190, max: 200 });
    assert.equal(input[0], 200);
});

// ---- publisher ----
const fakeClient = () => {
    const published = [];
    return { published, publish: (topic, body, opts, cb) => { published.push({ topic, body: JSON.parse(body) }); cb(); } };
};

test('publisher adds cmd_id and sent_at from injected generators', () => {
    const client = fakeClient();
    const sent = [];
    let n = 0;
    const { publishControl } = createControlPublisher(() => client, {
        now: () => 1000, newId: () => `id-${++n}`, onSent: (s) => sent.push(s)
    });
    publishControl({ fan: 'ON' }, 'manual');
    assert.equal(client.published[0].topic, CONTROL_TOPIC);
    assert.deepEqual(client.published[0].body, { fan: 'ON', alarm: 'OFF', power: 'ON', cmd_id: 'id-1', sent_at: 1000 });
    assert.deepEqual(sent, [{
        cmd_id: 'id-1', source: 'manual', sent_at: 1000, commands: { fan: 'ON', alarm: 'OFF', power: 'ON' }, actor: null
    }]);
});

test('publisher still skips identical commands even though cmd_id would differ', () => {
    const client = fakeClient();
    let n = 0;
    const { publishControl } = createControlPublisher(() => client, { newId: () => `id-${++n}` });
    assert.equal(publishControl({ fan: 'ON' }), true);
    assert.equal(publishControl({ fan: 'ON' }), false);
    assert.equal(client.published.length, 1);
});

test('a late publish error does not roll back a newer command', () => {
    const callbacks = [];
    const client = { publish: (topic, body, opts, cb) => callbacks.push(cb) };
    let n = 0;
    const { publishControl, getLastSent } = createControlPublisher(() => client, { now: () => n * 1000, newId: () => `id-${++n}` });

    publishControl({ fan: 'ON' });
    publishControl({ alarm: 'ON' });
    callbacks[0](new Error('timeout'));

    assert.deepEqual(getLastSent(), { commands: { fan: 'ON', alarm: 'ON', power: 'ON' }, cmd_id: 'id-2', sent_at: 2000, source: 'auto' });
});

test('a publish error on the latest command rolls back to the previous one', () => {
    const callbacks = [];
    const client = { publish: (topic, body, opts, cb) => callbacks.push(cb) };
    let n = 0;
    const { publishControl, getLastSent } = createControlPublisher(() => client, { now: () => n * 1000, newId: () => `id-${++n}` });

    publishControl({ fan: 'ON' });
    publishControl({ alarm: 'ON' });
    callbacks[1](new Error('timeout'));

    assert.deepEqual(getLastSent(), { commands: { fan: 'ON', alarm: 'OFF', power: 'ON' }, cmd_id: 'id-1', sent_at: 1000, source: 'auto' });
});

test('publisher passes the actor of a manual command to onSent', () => {
    const sent = [];
    const { publishControl } = createControlPublisher(() => fakeClient(), {
        now: () => 1000, newId: () => 'id-1', onSent: (s) => sent.push(s)
    });

    publishControl({ fan: 'ON', alarm: 'ON' }, 'manual', 'admin1');

    assert.equal(sent[0].actor, 'admin1');
});

test('recordSent stores the commands and actor of the sent command', async () => {
    await recordSent({ cmd_id: 's1', source: 'manual', sent_at: 1000, commands: { fan: 'ON', alarm: 'OFF', power: 'ON' }, actor: 'admin1' });

    const sample = await LatencySample.findOne({ cmd_id: 's1' }).lean();

    assert.deepEqual(sample.commands, { fan: 'ON', alarm: 'OFF', power: 'ON' });
    assert.equal(sample.actor, 'admin1');
});

test('recordSent without commands stores null commands and actor (old callers)', async () => {
    await recordSent({ cmd_id: 's2', source: 'auto', sent_at: 1000 });

    const sample = await LatencySample.findOne({ cmd_id: 's2' }).lean();

    assert.equal(sample.commands, null);
    assert.equal(sample.actor, null);
});

// ---- ack ----
test('recordAck stores latency = ack time - sent_at', async () => {
    await LatencySample.create({ cmd_id: 'a1', source: 'auto', sent_at: 1000 });
    assert.equal(await recordAck({ cmd_id: 'a1' }, () => 1250), 250);
    const sample = await LatencySample.findOne({ cmd_id: 'a1' }).lean();
    assert.equal(sample.acked_at, 1250);
    assert.equal(sample.latency_ms, 250);
});

test('recordAck ignores invalid, unknown and duplicate acks', async () => {
    await LatencySample.create({ cmd_id: 'a2', sent_at: 1000 });
    assert.equal(await recordAck(null, () => 1), null);
    assert.equal(await recordAck({}, () => 1), null);
    assert.equal(await recordAck({ cmd_id: 42 }, () => 1), null);
    assert.equal(await recordAck({ cmd_id: 'unknown' }, () => 1), null);
    assert.equal(await recordAck({ cmd_id: 'a2' }, () => 1100), 100);
    assert.equal(await recordAck({ cmd_id: 'a2' }, () => 9999), null);
    assert.equal((await LatencySample.findOne({ cmd_id: 'a2' }).lean()).latency_ms, 100);
});

// ---- API ----
const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/metrics/latency`;
};
// verifyToken tra user trong DB: token của một user thật, tạo một lần cho cả file.
const headers = {};
test.before(async () => {
    await User.deleteMany({});
    Object.assign(headers, (await createUserWithToken()).headers);
});

test('GET /metrics/latency returns 401 without token', async (t) => {
    assert.equal((await fetch(await start(t))).status, 401);
});

test('GET /metrics/latency returns 400 for bad range', async (t) => {
    const res = await fetch(`${await start(t)}?range=1y`, { headers });
    assert.equal(res.status, 400);
});

test('GET /metrics/latency returns empty stats by default range', async (t) => {
    const res = await fetch(await start(t), { headers });
    assert.deepEqual(await res.json(), { range: '24h', count: 0, avg: null, p50: null, p95: null, max: null, lost: 0 });
});

test('GET /metrics/latency aggregates acked samples and counts old unacked as lost', async (t) => {
    const now = Date.now();
    await LatencySample.create([
        { cmd_id: 'b1', sent_at: now - 5000, acked_at: now - 4900, latency_ms: 100 },
        { cmd_id: 'b2', sent_at: now - 6000, acked_at: now - 5700, latency_ms: 300 },
        { cmd_id: 'b3', sent_at: now - 60000 },            // mất ack
        { cmd_id: 'b4', sent_at: now - 1000 },             // vừa gửi, chưa tính mất
        { cmd_id: 'b5', sent_at: now - 2 * 3600 * 1000 }   // ngoài range 1h
    ]);
    const body = await (await fetch(`${await start(t)}?range=1h`, { headers })).json();
    assert.deepEqual(body, { range: '1h', count: 2, avg: 200, p50: 100, p95: 300, max: 300, lost: 1 });
});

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
const { setControlClient, resetControlCache } = require('../services/controlPublisher');
const { validateControl } = require('../utils/controlValidator');

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await RuleConfig.init();
});
test.after(async () => { await mongoose.disconnect(); });
test.afterEach(async () => {
    await RuleConfig.deleteMany({});
    setControlClient(null);
    resetControlCache();
});

const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/control`;
};

const token = (role) => jwt.sign({ userId: 'x', role }, process.env.JWT_SECRET);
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

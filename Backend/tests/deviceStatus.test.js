const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_device',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const User = require('../models/User');
const { createUserWithToken } = require('./testUsers');
const app = require('../app');
const DeviceStatusEvent = require('../models/DeviceStatusEvent');
const { buildStatusEvent, recordStatus } = require('../services/deviceStatus');
const { telemetryWatch } = require('../services/telemetryWatch');

test.before(async () => { await mongoose.connect(process.env.MONGO_URI); });
test.after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
});
test.afterEach(async () => { await DeviceStatusEvent.deleteMany({}); });

const T0 = new Date('2026-11-15T10:00:00Z');
const at = (ms) => new Date(T0.getTime() + ms);

// ---- hàm thuần ----
test('first online event has no offline duration', () => {
    assert.deepEqual(buildStatusEvent(null, 'online', T0), { status: 'online', at: T0, offline_duration_ms: null });
});

test('online after offline computes duration from the offline event', () => {
    const event = buildStatusEvent({ status: 'offline', at: T0 }, 'online', at(65000));
    assert.equal(event.offline_duration_ms, 65000);
});

test('offline event has no duration', () => {
    const event = buildStatusEvent({ status: 'online', at: T0 }, 'offline', at(1000));
    assert.equal(event.offline_duration_ms, null);
});

test('duplicate status is ignored', () => {
    assert.equal(buildStatusEvent({ status: 'online', at: T0 }, 'online', at(1000)), null);
});

test('invalid status payloads are ignored', () => {
    for (const bad of ['', 'ONLINE', 'reboot', null, undefined, 42]) {
        assert.equal(buildStatusEvent(null, bad, T0), null);
    }
});

test('negative duration from clock skew is clamped to 0', () => {
    assert.equal(buildStatusEvent({ status: 'offline', at: at(5000) }, 'online', T0).offline_duration_ms, 0);
});

// ---- DB ----
test('recordStatus stores offline then online with duration and skips duplicates', async () => {
    assert.ok(await recordStatus('offline', T0));
    assert.equal(await recordStatus('offline', at(1000)), null);
    const online = await recordStatus('online', at(60000));
    assert.equal(online.offline_duration_ms, 60000);
    assert.equal(await DeviceStatusEvent.countDocuments(), 2);
});

test('concurrent offline then online are both recorded in order', async () => {
    await DeviceStatusEvent.create({ status: 'online', at: T0, offline_duration_ms: null });

    await Promise.all([recordStatus('offline', at(1000)), recordStatus('online', at(4000))]);

    const latest = await DeviceStatusEvent.findOne().sort({ at: -1 }).lean();
    assert.equal(await DeviceStatusEvent.countDocuments(), 3);
    assert.equal(latest.status, 'online');
    assert.equal(latest.offline_duration_ms, 3000);
});

test('recordStatus ignores invalid payload without writing', async () => {
    assert.equal(await recordStatus('garbage', T0), null);
    assert.equal(await DeviceStatusEvent.countDocuments(), 0);
});

// ---- API ----
const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/device/status`;
};
// verifyToken tra user trong DB: token của một user thật, tạo một lần cho cả file.
const headers = {};
test.before(async () => {
    await User.deleteMany({});
    Object.assign(headers, (await createUserWithToken()).headers);
});

test('GET /device/status returns 401 without token', async (t) => {
    assert.equal((await fetch(await start(t))).status, 401);
});

test('GET /device/status is unknown when there are no events', async (t) => {
    const body = await (await fetch(await start(t), { headers })).json();
    assert.deepEqual(body, {
        status: 'unknown', since: null, events: [],
        last_telemetry_at: null, telemetry_stale: false, sensor_error: null
    });
});

test('GET /device/status returns latest status and at most 10 newest events', async (t) => {
    for (let i = 0; i < 12; i++) {
        await DeviceStatusEvent.create({ status: i % 2 === 0 ? 'offline' : 'online', at: at(i * 1000) });
    }
    const body = await (await fetch(await start(t), { headers })).json();
    assert.equal(body.status, 'online');
    assert.equal(body.since, at(11000).toISOString());
    assert.equal(body.events.length, 10);
    assert.equal(body.events[0].at, at(11000).toISOString());
});

test('GET /device/status includes the telemetry watch snapshot', async (t) => {
    t.mock.method(console, 'warn', () => {});
    const lastAt = new Date();
    telemetryWatch.recordTelemetry({ at: lastAt, sensorError: 'dht22' });

    const body = await (await fetch(await start(t), { headers })).json();
    assert.equal(body.last_telemetry_at, lastAt.toISOString());
    assert.equal(body.telemetry_stale, false);
    assert.equal(body.sensor_error, 'dht22');
    assert.equal(body.status, 'unknown');
});

test('GET /device/status reports stale telemetry from the watch', async (t) => {
    t.mock.method(telemetryWatch, 'getSnapshot', () => ({ last_telemetry_at: T0, telemetry_stale: true, sensor_error: null }));

    const body = await (await fetch(await start(t), { headers })).json();
    assert.equal(body.telemetry_stale, true);
    assert.equal(body.last_telemetry_at, T0.toISOString());
});

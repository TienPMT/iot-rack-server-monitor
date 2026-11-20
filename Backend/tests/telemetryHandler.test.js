const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_telemetry',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const SensorData = require('../models/SensorData');
const RuleConfig = require('../models/RuleConfig');
const { setControlClient, resetControlCache } = require('../services/controlPublisher');
const { handleTelemetry } = require('../services/telemetryHandler');
const { telemetryWatch } = require('../services/telemetryWatch');

const fakeClient = () => {
    const published = [];
    return {
        published,
        publish: (topic, payload, options, cb) => { published.push({ topic, payload: JSON.parse(payload) }); cb(null); }
    };
};
const message = (payload) => Buffer.from(JSON.stringify(payload));

let client;
test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await RuleConfig.init();
});
test.after(async () => { await mongoose.disconnect(); });
test.beforeEach((t) => {
    client = fakeClient();
    setControlClient(client);
    // Handler log mỗi gói; tắt log để output test gọn, vẫn kiểm tra được qua mock.calls
    t.mock.method(console, 'log', () => {});
    t.mock.method(console, 'warn', () => {});
    t.mock.method(telemetryWatch, 'recordTelemetry', () => {});
});
test.afterEach(async () => {
    await SensorData.deleteMany({});
    await RuleConfig.deleteMany({});
    setControlClient(null);
    resetControlCache();
});

test('sensor-error packet with a leak is saved without readings and turns the alarm ON', async () => {
    assert.equal(await handleTelemetry(message({ water_leak: true, sensor_error: 'dht22' })), true);

    const rows = await SensorData.find().lean();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].temperature, null);
    assert.equal(rows[0].humidity, null);
    assert.equal(rows[0].water_leak, true);
    assert.equal(rows[0].sensor_error, 'dht22');
    assert.equal(client.published.length, 1);
    assert.deepEqual(
        { fan: client.published[0].payload.fan, alarm: client.published[0].payload.alarm, power: client.published[0].payload.power },
        { fan: 'OFF', alarm: 'ON', power: 'ON' }
    );
});

const commandsOf = ({ fan, alarm, power }) => ({ fan, alarm, power });

test('a running fan stays ON across sensor-error packets and a leak still turns the alarm ON', async () => {
    await handleTelemetry(message({ temperature: 60, humidity: 50, water_leak: false }));
    await handleTelemetry(message({ water_leak: false, sensor_error: 'dht22' }));
    await handleTelemetry(message({ water_leak: true, sensor_error: 'dht22' }));

    assert.deepEqual(client.published.map((p) => commandsOf(p.payload)), [
        { fan: 'ON', alarm: 'OFF', power: 'ON' },
        { fan: 'ON', alarm: 'ON', power: 'ON' }
    ]);
});

test('normal packet with sensor_error null is handled as a normal reading', async () => {
    assert.equal(await handleTelemetry(message({ temperature: 30, humidity: 50, water_leak: false, sensor_error: null })), true);

    const [row] = await SensorData.find().lean();
    assert.equal(row.temperature, 30);
    assert.equal(row.humidity, 50);
    assert.equal(Object.hasOwn(row, 'sensor_error'), false);
    assert.deepEqual(recorded(), [{ at: row.timestamp, sensorError: null }]);
});

const recorded = () => telemetryWatch.recordTelemetry.mock.calls.map((c) => c.arguments[0]);

test('saved packets are recorded into the telemetry watch with their save time and sensor error', async () => {
    await handleTelemetry(message({ water_leak: false, sensor_error: 'dht22' }));
    await handleTelemetry(message({ temperature: 30, humidity: 50, water_leak: false }));

    const rows = await SensorData.find().sort({ _id: 1 }).lean();
    assert.deepEqual(recorded(), [
        { at: rows[0].timestamp, sensorError: 'dht22' },
        { at: rows[1].timestamp, sensorError: null }
    ]);
});

test('sensor-error packet does not warn per packet (the watch logs per episode)', async () => {
    await handleTelemetry(message({ water_leak: false, sensor_error: 'dht22' }));
    assert.equal(console.warn.mock.callCount(), 0);
});

test('rejected packets are not recorded into the telemetry watch', async () => {
    await handleTelemetry(message({ water_leak: true, sensor_error: 'bmp280' }));
    assert.equal(telemetryWatch.recordTelemetry.mock.callCount(), 0);
});

test('normal packet is saved without a sensor_error field', async () => {
    assert.equal(await handleTelemetry(message({ temperature: 30, humidity: 50, water_leak: false })), true);

    const [row] = await SensorData.find().lean();
    assert.equal(row.temperature, 30);
    assert.equal(Object.hasOwn(row, 'sensor_error'), false);
});

test('invalid or ambiguous packets are not saved and do not trigger rules', async () => {
    for (const bad of [{ water_leak: true, sensor_error: 'bmp280' }, { temperature: 30, humidity: 50, water_leak: true, sensor_error: 'dht22' }]) {
        assert.equal(await handleTelemetry(message(bad)), false);
    }
    assert.equal(await SensorData.countDocuments(), 0);
    assert.equal(client.published.length, 0);
});

test('non-JSON message is logged and dropped', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    assert.equal(await handleTelemetry(Buffer.from('not json')), false);
    assert.equal(logged.mock.callCount(), 1);
    assert.equal(await SensorData.countDocuments(), 0);
});

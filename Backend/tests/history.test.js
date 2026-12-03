const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_history',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const User = require('../models/User');
const { createUserWithToken } = require('./testUsers');
const app = require('../app');
const SensorData = require('../models/SensorData');
const {
    HISTORY_RANGES_MS, MAX_HISTORY_POINTS, parseHistoryRange, historyWindowStart, bucketSizeMs
} = require('../utils/historyRange');

const MINUTE_MS = 60 * 1000;
let server;
let base;
let userToken;
const token = () => userToken;
const get = (path, withToken = true) =>
    fetch(`${base}${path}`, withToken ? { headers: { Authorization: `Bearer ${token()}` } } : {});
const reading = (agoMs, extra = {}) =>
    ({ temperature: 30, humidity: 50, water_leak: false, timestamp: new Date(Date.now() - agoMs), ...extra });

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    // verifyToken tra user trong DB: token của một user thật
    await User.deleteMany({});
    userToken = (await createUserWithToken()).token;
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
    server.close();
    await User.deleteMany({});
    await mongoose.disconnect();
});
test.afterEach(async () => { await SensorData.deleteMany({}); });

// ---- hàm thuần ----
test('parseHistoryRange maps known ranges and rejects everything else', () => {
    assert.equal(parseHistoryRange('1h'), HISTORY_RANGES_MS['1h']);
    for (const bad of ['2h', '', '__proto__', ['1h'], { a: '1h' }, null, 5]) {
        assert.equal(parseHistoryRange(bad), null);
    }
});

test('historyWindowStart subtracts the range from the injected clock', () => {
    assert.equal(historyWindowStart(1000, 5000).getTime(), 4000);
});

test('bucketSizeMs keeps points under the cap', () => {
    for (const rangeMs of Object.values(HISTORY_RANGES_MS)) {
        // +1: cửa sổ không căn theo mốc bucket có thể chạm thêm một bucket
        assert.ok(Math.ceil(rangeMs / bucketSizeMs(rangeMs)) + 1 <= MAX_HISTORY_POINTS);
    }
});

// ---- HTTP + DB ----
test('returns 401 without token', async () => {
    assert.equal((await get('/api/history', false)).status, 401);
});

test('without range keeps old behaviour: 50 newest, descending', async () => {
    await SensorData.insertMany(Array.from({ length: 60 }, (_, i) => reading(i * MINUTE_MS)));
    const body = await (await get('/api/history')).json();
    assert.equal(body.length, 50);
    assert.ok(new Date(body[0].timestamp) > new Date(body[49].timestamp));
});

test('returns 400 for unknown and repeated (array) range', async () => {
    for (const q of ['range=2h', 'range=', 'range=1h&range=24h']) {
        const res = await get(`/api/history?${q}`);
        assert.equal(res.status, 400, q);
        assert.ok((await res.json()).message);
    }
});

test('range filters the window and sorts ascending', async () => {
    await SensorData.insertMany([
        reading(10 * MINUTE_MS, { temperature: 31 }),
        reading(90 * MINUTE_MS, { temperature: 99 }),
        reading(30 * MINUTE_MS, { temperature: 32 })
    ]);
    const body = await (await get('/api/history?range=1h')).json();
    assert.deepEqual(body.map((r) => r.temperature), [32, 31]);
    assert.deepEqual(Object.keys(body[0]).sort(), ['humidity', 'temperature', 'timestamp', 'water_leak']);
});

test('returns empty array when window has no readings', async () => {
    await SensorData.insertMany([reading(2 * 60 * MINUTE_MS)]);
    assert.deepEqual(await (await get('/api/history?range=1h')).json(), []);
});

test('downsamples over 500 points, averages to 0.1 and keeps leak flag', async () => {
    // 1200 điểm trải trong 55 phút; điểm thứ 600 có rò rỉ.
    const docs = Array.from({ length: 1200 }, (_, i) => reading(
        (1200 - i) * 2750,
        { temperature: 20 + (i % 7) / 3, humidity: 40 + (i % 5) / 3, water_leak: i === 600 }
    ));
    await SensorData.insertMany(docs);
    const body = await (await get('/api/history?range=1h')).json();
    assert.ok(body.length > 1 && body.length <= MAX_HISTORY_POINTS);
    assert.equal(body.filter((p) => p.water_leak).length, 1);
    const times = body.map((p) => new Date(p.timestamp).getTime());
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    for (const p of body) {
        assert.equal(p.temperature, Math.round(p.temperature * 10) / 10);
        assert.equal(p.humidity, Math.round(p.humidity * 10) / 10);
    }
});

test('range keeps a sensor-error row with null readings among normal rows', async () => {
    await SensorData.insertMany([
        reading(30 * MINUTE_MS, { temperature: 31 }),
        reading(20 * MINUTE_MS, { temperature: null, humidity: null, water_leak: true, sensor_error: 'dht22' }),
        reading(10 * MINUTE_MS, { temperature: 33 })
    ]);
    const body = await (await get('/api/history?range=1h')).json();
    assert.deepEqual(body.map((r) => [r.temperature, r.humidity, r.water_leak]), [[31, 50, false], [null, null, true], [33, 50, false]]);
    assert.deepEqual(Object.keys(body[1]).sort(), ['humidity', 'temperature', 'timestamp', 'water_leak']);
});

test('downsampling ignores null readings in averages and keeps leak from a sensor-error row', async () => {
    // 1200 điểm trong 55 phút; điểm 600 là gói lỗi cảm biến có rò rỉ, đứng riêng một bucket với các điểm 30 °C.
    const docs = Array.from({ length: 1200 }, (_, i) => reading((1200 - i) * 2750,
        i === 600 ? { temperature: null, humidity: null, water_leak: true, sensor_error: 'dht22' } : {}));
    await SensorData.insertMany(docs);
    const body = await (await get('/api/history?range=1h')).json();
    assert.ok(body.length > 1 && body.length <= MAX_HISTORY_POINTS);
    assert.equal(body.filter((p) => p.water_leak).length, 1);
    for (const p of body) {
        assert.equal(p.temperature, 30);
        assert.equal(p.humidity, 50);
    }
});

test('downsampling returns null readings for a bucket holding only sensor-error rows', async () => {
    // Toàn bộ là gói lỗi cảm biến: $avg ra null, không được làm tròn thành 0
    const docs = Array.from({ length: 600 }, (_, i) => reading((600 - i) * 5000,
        { temperature: null, humidity: null, water_leak: false, sensor_error: 'dht22' }));
    await SensorData.insertMany(docs);
    const body = await (await get('/api/history?range=1h')).json();
    assert.ok(body.length > 0);
    for (const p of body) {
        assert.equal(p.temperature, null);
        assert.equal(p.humidity, null);
    }
});

test('history returns generic 500 and logs the error when the database fails', async (t) => {
    mock.method(SensorData, 'find', () => { throw new Error('db-secret-detail'); });
    const logged = mock.method(console, 'error', () => {});
    t.after(() => mock.restoreAll());

    const res = await get('/api/history');

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: 'Lỗi truy xuất CSDL' });
    assert.equal(logged.mock.callCount(), 1);
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi truy xuat lich su:', 'db-secret-detail']);
});

const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../app');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ensureAdmin } = require('../scripts/createAdmin');

test.before(async () => { await mongoose.connect(process.env.MONGO_URI); });
test.after(async () => { await mongoose.disconnect(); });
test.afterEach(async () => { await User.deleteMany({}); });

const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api`;
};

const post = (url, body) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
});

test('register ignores role from body and creates a user', async (t) => {
    const base = await start(t);

    const res = await post(`${base}/register`, { username: 'mallory', password: 'password1', role: 'admin' });

    assert.equal(res.status, 201);
    assert.equal((await User.findOne({ username: 'mallory' })).role, 'user');
});

test('register returns 400 for short username or short password', async (t) => {
    const base = await start(t);

    assert.equal((await post(`${base}/register`, { username: 'ab', password: 'password1' })).status, 400);
    assert.equal((await post(`${base}/register`, { username: 'valid', password: 'short' })).status, 400);
    assert.equal(await User.countDocuments(), 0);
});

test('register returns 400 for duplicate username', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'dupuser', password: 'password1' });

    const res = await post(`${base}/register`, { username: 'dupuser', password: 'password1' });

    assert.equal(res.status, 400);
});

test('login returns a token for correct credentials and 400 otherwise', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'loginok', password: 'password1' });

    const ok = await post(`${base}/login`, { username: 'loginok', password: 'password1' });
    const bad = await post(`${base}/login`, { username: 'loginok', password: 'wrongpass' });
    const malformed = await post(`${base}/login`, { username: { $ne: null }, password: 'x' });

    assert.equal(ok.status, 200);
    assert.ok((await ok.json()).token);
    assert.equal(bad.status, 400);
    assert.equal(malformed.status, 400);
});

test('login token carries the username so manual commands record who sent them', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'tokenname', password: 'password1' });

    const { token } = await (await post(`${base}/login`, { username: 'tokenname', password: 'password1' })).json();

    assert.equal(jwt.decode(token).username, 'tokenname');
});

test('login returns 429 after 5 wrong passwords', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'victim', password: 'password1' });

    for (let i = 0; i < 5; i++) {
        assert.equal((await post(`${base}/login`, { username: 'victim', password: 'wrongpass' })).status, 400);
    }
    const blocked = await post(`${base}/login`, { username: 'victim', password: 'password1' });

    assert.equal(blocked.status, 429);
});

test('register and login return 400 for a non-JSON body', async (t) => {
    const base = await start(t);
    const sendText = (path) => fetch(`${base}/${path}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' });

    assert.equal((await sendText('register')).status, 400);
    assert.equal((await sendText('login')).status, 400);
});

test('/history returns 401 without token, with bad token, and without Bearer prefix', async (t) => {
    const base = await start(t);
    const valid = jwt.sign({ userId: 'x', role: 'user' }, process.env.JWT_SECRET);

    const missing = await fetch(`${base}/history`);
    const bad = await fetch(`${base}/history`, { headers: { Authorization: 'Bearer nope' } });
    const noPrefix = await fetch(`${base}/history`, { headers: { Authorization: valid } });

    assert.equal(missing.status, 401);
    assert.equal(bad.status, 401);
    assert.equal(noPrefix.status, 401);
});

test('ensureAdmin creates, promotes and is idempotent without duplicates', async () => {
    assert.equal(await ensureAdmin('rootadmin', 'password1'), 'created');
    assert.equal(await ensureAdmin('rootadmin', 'password1'), 'unchanged');
    await User.create({ username: 'plainuser', password: 'hash', role: 'user' });

    assert.equal(await ensureAdmin('plainuser', 'password1'), 'promoted');

    const promoted = await User.findOne({ username: 'plainuser' });
    assert.equal(promoted.role, 'admin');
    // Mật khẩu cũ (có thể do người khác tự đăng ký) bị thay bằng ADMIN_PASSWORD
    assert.ok(await bcrypt.compare('password1', promoted.password));
    assert.equal(await User.countDocuments({ username: 'rootadmin' }), 1);
});

// ---- lỗi DB: 500 chung cho client, chi tiết chỉ nằm trong log ----
const DB_FAILURE = 'db-secret-detail';
const failOn = (t, method) => {
    mock.method(User, method, async () => { throw new Error(DB_FAILURE); });
    const logged = mock.method(console, 'error', () => {});
    t.after(() => mock.restoreAll());
    return logged;
};

test('register returns generic 500 and logs the error when the database fails', async (t) => {
    const base = await start(t);
    const logged = failOn(t, 'findOne');

    const res = await post(`${base}/register`, { username: 'alice01', password: 'password1' });

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { message: 'Lỗi server' });
    assert.equal(logged.mock.callCount(), 1);
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi dang ky:', DB_FAILURE]);
});

test('login returns generic 500 and logs the error when the database fails', async (t) => {
    const base = await start(t);
    const logged = failOn(t, 'findOne');

    const res = await post(`${base}/login`, { username: 'alice01', password: 'password1' });

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { message: 'Lỗi server' });
    assert.equal(logged.mock.callCount(), 1);
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi dang nhap:', DB_FAILURE]);
});

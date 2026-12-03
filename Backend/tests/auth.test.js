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
const AuditLog = require('../models/AuditLog');
const { ensureAdmin } = require('../scripts/createAdmin');

test.before(async () => { await mongoose.connect(process.env.MONGO_URI); });
test.after(async () => { await mongoose.disconnect(); });
test.afterEach(async () => {
    await User.deleteMany({});
    await AuditLog.deleteMany({});
});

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

// Tự đăng ký tạo tài khoản pending: giả lập admin duyệt để đăng nhập được.
const registerApproved = async (base, username, password) => {
    await post(`${base}/register`, { username, password });
    await User.updateOne({ username }, { $set: { status: 'active' } });
};
const loginToken = async (base, username, password) =>
    (await (await post(`${base}/login`, { username, password })).json()).token;
const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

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

test('register creates a pending account and says it waits for approval', async (t) => {
    const base = await start(t);

    const res = await post(`${base}/register`, { username: 'newbie', password: 'password1' });

    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { message: 'Đã gửi đăng ký, chờ quản trị viên duyệt.', status: 'pending' });
    assert.equal((await User.findOne({ username: 'newbie' })).status, 'pending');
});

test('register writes a user.register audit entry with the new username as actor', async (t) => {
    const base = await start(t);

    await post(`${base}/register`, { username: 'newbie', password: 'password1' });
    const entries = await AuditLog.find({ action: 'user.register' }).lean();

    assert.equal(entries.length, 1);
    assert.equal(entries[0].actor, 'newbie');
    assert.equal(entries[0].target, 'newbie');
});

test('login of a pending account returns 403 with the pending message and no token', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'waiting', password: 'password1' });

    const res = await post(`${base}/login`, { username: 'waiting', password: 'password1' });

    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { message: 'Tài khoản đang chờ quản trị viên duyệt.', status: 'pending' });
});

test('login of a disabled account returns 403 with the locked message', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'locked', 'password1');
    await User.updateOne({ username: 'locked' }, { $set: { status: 'disabled' } });

    const res = await post(`${base}/login`, { username: 'locked', password: 'password1' });

    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { message: 'Tài khoản đã bị khóa.', status: 'disabled' });
});

test('login of a pending account with a wrong password still returns the generic 400', async (t) => {
    const base = await start(t);
    await post(`${base}/register`, { username: 'waiting', password: 'password1' });

    const res = await post(`${base}/login`, { username: 'waiting', password: 'wrongpass' });

    assert.equal(res.status, 400);
    assert.equal((await res.json()).message, 'Sai tài khoản hoặc mật khẩu');
});

test('login works for an old account without a status field', async (t) => {
    const base = await start(t);
    const hash = await bcrypt.hash('password1', 4);
    await User.collection.insertOne({ username: 'legacy', password: hash, role: 'user' });

    const res = await post(`${base}/login`, { username: 'legacy', password: 'password1' });

    assert.equal(res.status, 200);
});

test('login returns a token for correct credentials and 400 otherwise', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'loginok', 'password1');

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
    await registerApproved(base, 'tokenname', 'password1');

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

// ---- verifyToken tra user trong DB ----
test('a token is accepted while its user is active', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'activeone', 'password1');
    const token = await loginToken(base, 'activeone', 'password1');

    assert.equal((await fetch(`${base}/control/last`, bearer(token))).status, 200);
});

for (const status of ['disabled', 'pending']) {
    test(`a token is rejected with 401 once its user becomes ${status}`, async (t) => {
        const base = await start(t);
        await registerApproved(base, 'changing', 'password1');
        const token = await loginToken(base, 'changing', 'password1');
        await User.updateOne({ username: 'changing' }, { $set: { status } });

        const res = await fetch(`${base}/control/last`, bearer(token));

        assert.equal(res.status, 401);
        assert.deepEqual(await res.json(), { message: 'Tài khoản không còn hiệu lực. Hãy đăng nhập lại.' });
    });
}

test('a token is rejected with 401 once its user is deleted', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'gone', 'password1');
    const token = await loginToken(base, 'gone', 'password1');
    await User.deleteOne({ username: 'gone' });

    assert.equal((await fetch(`${base}/control/last`, bearer(token))).status, 401);
});

test('a validly signed token without a usable userId gets the invalid-token 401', async (t) => {
    const base = await start(t);
    const token = jwt.sign({ userId: 'x', role: 'admin' }, process.env.JWT_SECRET);

    const res = await fetch(`${base}/control/last`, bearer(token));

    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { message: 'Token không hợp lệ.' });
});

test('an admin demoted after login loses admin rights at once', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'demoted', 'password1');
    await User.updateOne({ username: 'demoted' }, { $set: { role: 'admin' } });
    const token = await loginToken(base, 'demoted', 'password1');
    await User.updateOne({ username: 'demoted' }, { $set: { role: 'user' } });

    const res = await fetch(`${base}/control/history`, bearer(token));

    assert.equal(res.status, 403);
});

test('ensureAdmin activates a disabled admin and promotes a pending user to an active admin', async () => {
    await User.create({ username: 'lockedadmin', password: 'hash', role: 'admin', status: 'disabled' });
    await User.create({ username: 'pendinguser', password: 'hash', role: 'user', status: 'pending' });

    assert.equal(await ensureAdmin('lockedadmin', 'password1'), 'activated');
    assert.equal(await ensureAdmin('pendinguser', 'password1'), 'promoted');

    assert.equal((await User.findOne({ username: 'lockedadmin' })).status, 'active');
    assert.equal((await User.findOne({ username: 'pendinguser' })).status, 'active');
});

test('ensureAdmin leaves an old admin without a status field unchanged', async () => {
    await User.collection.insertOne({ username: 'oldadmin', password: 'hash', role: 'admin' });

    assert.equal(await ensureAdmin('oldadmin', 'password1'), 'unchanged');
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

test('verifyToken returns generic 500 and logs the error when the user lookup fails', async (t) => {
    const base = await start(t);
    await registerApproved(base, 'lookup', 'password1');
    const token = await loginToken(base, 'lookup', 'password1');
    const logged = failOn(t, 'findById');

    const res = await fetch(`${base}/control/last`, bearer(token));

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { message: 'Lỗi server' });
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi xac thuc token:', DB_FAILURE]);
});

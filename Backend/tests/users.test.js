const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_users',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const app = require('../app');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { recordAudit } = require('../services/auditLog');
const { createUserWithToken } = require('./testUsers');

const ADMIN_NAME = 'boss';
let admin;
let base;
let server;

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await User.init();
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(async () => {
    server.close();
    await mongoose.disconnect();
});
test.beforeEach(async () => {
    admin = await createUserWithToken({ role: 'admin', username: ADMIN_NAME });
});
test.afterEach(async () => {
    await User.deleteMany({});
    await AuditLog.deleteMany({});
    mock.restoreAll();
});

const call = (method, path, { headers = admin.headers, body } = {}) => fetch(`${base}${path}`, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
});
const patchUser = (id, body, headers) => call('PATCH', `/users/${id}`, { body, headers });

// ---- quyền truy cập ----
test('user and audit endpoints return 401 without token and 403 for a normal user', async () => {
    const { headers } = await createUserWithToken();
    const anon = { 'X-None': '1' };

    for (const [method, path] of [['GET', '/users'], ['POST', '/users'], ['PATCH', `/users/${admin.user._id}`], ['GET', '/audit']]) {
        const body = method === 'GET' ? undefined : {};
        assert.equal((await call(method, path, { headers: anon, body })).status, 401, `${method} ${path}`);
        assert.equal((await call(method, path, { headers, body })).status, 403, `${method} ${path}`);
    }
});

// ---- GET /users ----
test('GET /users lists users newest first without password hashes', async () => {
    await createUserWithToken({ username: 'carol', status: 'pending' });

    const res = await call('GET', '/users');
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(body.items.map((u) => [u.username, u.role, u.status]), [['carol', 'user', 'pending'], [ADMIN_NAME, 'admin', 'active']]);
    assert.deepEqual(Object.keys(body.items[0]).sort(), ['created_at', 'id', 'role', 'status', 'username']);
    assert.equal(JSON.stringify(body).includes('password'), false);
    assert.equal(body.total, 2);
});

test('GET /users shows an old account without status as active', async () => {
    await User.collection.insertOne({ username: 'legacy', password: 'hash', role: 'user' });

    const body = await (await call('GET', '/users')).json();

    assert.equal(body.items.find((u) => u.username === 'legacy').status, 'active');
});

test('GET /users paginates and rejects a bad limit', async () => {
    await createUserWithToken({ username: 'u1' });
    await createUserWithToken({ username: 'u2' });

    const body = await (await call('GET', '/users?page=2&limit=2')).json();

    assert.deepEqual({ page: body.page, limit: body.limit, total: body.total }, { page: 2, limit: 2, total: 3 });
    assert.deepEqual(body.items.map((u) => u.username), [ADMIN_NAME]);
    assert.equal((await call('GET', '/users?limit=101')).status, 400);
});

// ---- POST /users ----
test('POST /users creates an active user who can log in at once', async () => {
    const res = await call('POST', '/users', { body: { username: 'dave', password: 'password1', role: 'user' } });
    const body = await res.json();
    const login = await call('POST', '/login', { headers: {}, body: { username: 'dave', password: 'password1' } });

    assert.equal(res.status, 201);
    assert.deepEqual([body.username, body.role, body.status], ['dave', 'user', 'active']);
    assert.equal('password' in body, false);
    assert.equal(login.status, 200);
    assert.ok(await bcrypt.compare('password1', (await User.findOne({ username: 'dave' })).password));
});

test('POST /users defaults the role to user and can create an admin', async () => {
    const plain = await (await call('POST', '/users', { body: { username: 'erin', password: 'password1' } })).json();
    const boss2 = await (await call('POST', '/users', { body: { username: 'frank', password: 'password1', role: 'admin' } })).json();

    assert.equal(plain.role, 'user');
    assert.equal(boss2.role, 'admin');
});

test('POST /users returns 400 for invalid username, password or role', async () => {
    const bodies = [
        { username: 'ab', password: 'password1' },
        { username: 'valid', password: 'short' },
        { username: 'valid', password: 'password1', role: 'root' },
        { username: { $ne: null }, password: 'password1' }
    ];
    for (const body of bodies) {
        assert.equal((await call('POST', '/users', { body })).status, 400, JSON.stringify(body));
    }
    assert.equal(await User.countDocuments(), 1);
});

test('POST /users returns 409 for an existing username', async () => {
    const res = await call('POST', '/users', { body: { username: ADMIN_NAME, password: 'password1' } });

    assert.equal(res.status, 409);
});

test('POST /users writes a user.create audit entry', async () => {
    await call('POST', '/users', { body: { username: 'gina', password: 'password1', role: 'admin' } });

    const [entry] = await AuditLog.find({ action: 'user.create' }).lean();

    assert.deepEqual([entry.actor, entry.target, entry.detail], [ADMIN_NAME, 'gina', { role: 'admin' }]);
});

// ---- PATCH /users/:id ----
test('PATCH /users/:id approves a pending user who can then log in', async () => {
    await call('POST', '/register', { headers: {}, body: { username: 'hank', password: 'password1' } });
    const pending = await User.findOne({ username: 'hank' });

    const res = await patchUser(pending._id, { status: 'active' });
    const login = await call('POST', '/login', { headers: {}, body: { username: 'hank', password: 'password1' } });

    assert.equal(res.status, 200);
    assert.equal((await res.json()).status, 'active');
    assert.equal(login.status, 200);
});

test('PATCH /users/:id disables a user and their token stops working', async () => {
    const victim = await createUserWithToken();

    const res = await patchUser(victim.user._id, { status: 'disabled' });

    assert.equal(res.status, 200);
    assert.equal((await call('GET', '/control/last', { headers: victim.headers })).status, 401);
});

test('PATCH /users/:id changes the role and writes a user.update audit entry old -> new', async () => {
    const target = await createUserWithToken({ username: 'ivan', status: 'pending' });

    const body = await (await patchUser(target.user._id, { role: 'admin', status: 'active' })).json();
    const [entry] = await AuditLog.find({ action: 'user.update' }).lean();

    assert.deepEqual([body.role, body.status], ['admin', 'active']);
    assert.deepEqual([entry.actor, entry.target], [ADMIN_NAME, 'ivan']);
    assert.deepEqual(entry.detail, { role: { from: 'user', to: 'admin' }, status: { from: 'pending', to: 'active' } });
});

test('PATCH /users/:id with unchanged values returns 200 and writes no audit entry', async () => {
    const target = await createUserWithToken();

    const res = await patchUser(target.user._id, { role: 'user', status: 'active' });

    assert.equal(res.status, 200);
    assert.equal(await AuditLog.countDocuments(), 0);
});

test('PATCH /users/:id returns 400 for a malformed id and 404 for an unknown id', async () => {
    assert.equal((await patchUser('not-an-id', { status: 'active' })).status, 400);
    assert.equal((await patchUser('aaaaaaaaaaaa', { status: 'active' })).status, 400);
    assert.equal((await patchUser(new mongoose.Types.ObjectId(), { status: 'active' })).status, 404);
});

test('PATCH /users/:id returns 400 for an empty body, unknown field or bad value', async () => {
    const target = await createUserWithToken();

    for (const body of [{}, { password: 'x' }, { status: 'banned' }, { role: 'root' }, ['status']]) {
        assert.equal((await patchUser(target.user._id, body)).status, 400, JSON.stringify(body));
    }
});

test('PATCH /users/:id returns 409 when an admin changes their own role or status', async () => {
    await createUserWithToken({ role: 'admin', username: 'backup' });

    const demote = await patchUser(admin.user._id, { role: 'user' });
    const disable = await patchUser(admin.user._id, { status: 'disabled' });

    assert.equal(demote.status, 409);
    assert.equal(disable.status, 409);
    assert.equal((await User.findById(admin.user._id)).role, 'admin');
});

test('PATCH /users/:id returns 409 when an admin targets themself with an upper-case id', async () => {
    await createUserWithToken({ role: 'admin', username: 'backup' });

    const res = await patchUser(String(admin.user._id).toUpperCase(), { status: 'disabled' });

    assert.equal(res.status, 409);
    assert.equal((await User.findById(admin.user._id)).status, 'active');
});

test('PATCH /users/:id returns 409 when it would leave no active admin', async () => {
    const other = await createUserWithToken({ role: 'admin', username: 'otheradmin' });
    // Giả lập hai admin khóa nhau cùng lúc: lúc kiểm tra không còn admin hoạt động nào khác
    mock.method(User, 'countDocuments', async () => 0);

    const res = await patchUser(other.user._id, { status: 'disabled' });

    assert.equal(res.status, 409);
    assert.equal((await User.findById(other.user._id)).status, 'active');
});

test('PATCH /users/:id lets an admin demote another admin while an active admin remains', async () => {
    const other = await createUserWithToken({ role: 'admin', username: 'otheradmin' });

    const res = await patchUser(other.user._id, { role: 'user' });

    assert.equal(res.status, 200);
});

// ---- GET /audit ----
test('GET /audit lists entries newest first with pagination', async () => {
    await AuditLog.create([
        { at: new Date(1000), actor: 'a', action: 'user.create', target: 'x' },
        { at: new Date(3000), actor: 'c', action: 'rules.update', target: 'rules', detail: { mode: { from: 'auto', to: 'manual' } } },
        { at: new Date(2000), actor: 'b', action: 'control.manual', target: 'cmd1' }
    ]);

    const first = await (await call('GET', '/audit?limit=2')).json();
    const second = await (await call('GET', '/audit?page=2&limit=2')).json();

    assert.deepEqual(first.items.map((e) => e.actor), ['c', 'b']);
    assert.deepEqual(first.items[0].detail, { mode: { from: 'auto', to: 'manual' } });
    assert.deepEqual(Object.keys(first.items[0]).sort(), ['action', 'actor', 'at', 'detail', 'id', 'target']);
    assert.deepEqual(second.items.map((e) => e.actor), ['a']);
    assert.equal(first.total, 3);
});

test('GET /audit returns 400 for a bad page', async () => {
    assert.equal((await call('GET', '/audit?page=0')).status, 400);
});

// ---- ghi nhật ký ----
test('recordAudit logs a failed write instead of throwing', async () => {
    mock.method(AuditLog, 'create', async () => { throw new Error('audit-down'); });
    const logged = mock.method(console, 'error', () => {});

    await recordAudit({ actor: 'a', action: 'user.create', target: 'b' });

    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi ghi nhat ky thao tac:', 'audit-down']);
});

test('POST /users still returns 201 when the audit write fails', async () => {
    mock.method(AuditLog, 'create', async () => { throw new Error('audit-down'); });
    mock.method(console, 'error', () => {});

    const res = await call('POST', '/users', { body: { username: 'jill', password: 'password1' } });

    assert.equal(res.status, 201);
});

test('GET /users returns generic 500 and logs the error when the database fails', async () => {
    mock.method(User, 'countDocuments', async () => { throw new Error('db-secret-detail'); });
    const logged = mock.method(console, 'error', () => {});

    const res = await call('GET', '/users');

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { message: 'Loi may chu.' });
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi lay danh sach tai khoan:', 'db-secret-detail']);
});

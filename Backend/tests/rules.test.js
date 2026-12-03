const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test_rules',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const mongoose = require('mongoose');
const app = require('../app');
const RuleConfig = require('../models/RuleConfig');
const { getRuleConfig } = require('../services/ruleEngine');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { createUserWithToken } = require('./testUsers');

const ADMIN_NAME = 'ruleadmin';
const tokens = {};

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await RuleConfig.init();
    await User.deleteMany({});
    tokens.admin = (await createUserWithToken({ role: 'admin', username: ADMIN_NAME })).token;
    tokens.user = (await createUserWithToken({ role: 'user' })).token;
});
test.after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
});
test.afterEach(async () => {
    await RuleConfig.deleteMany({});
    await AuditLog.deleteMany({});
});

const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/rules`;
};

const auth = (role) => ({
    Authorization: `Bearer ${tokens[role]}`,
    'Content-Type': 'application/json'
});
const put = (url, role, body) => fetch(url, { method: 'PUT', headers: auth(role), body: JSON.stringify(body) });

test('GET /rules returns 401 without token', async (t) => {
    const url = await start(t);
    assert.equal((await fetch(url)).status, 401);
});

test('GET /rules returns defaults for a normal user and creates one document', async (t) => {
    const url = await start(t);

    const res = await fetch(url, { headers: auth('user') });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.fan_temp_threshold, 45);
    assert.equal(body.critical_temp_threshold, 50);
    assert.equal(body.humidity_alert_threshold, 85);
    assert.equal(body.mode, 'auto');
    assert.equal(body.critical_power_enabled, true);
    assert.equal(await RuleConfig.countDocuments(), 1);
});

test('PUT /rules returns 401 without token and 403 for a normal user', async (t) => {
    const url = await start(t);

    const anon = await fetch(url, { method: 'PUT', body: '{}' });
    const user = await put(url, 'user', { fan_temp_threshold: 40 });

    assert.equal(anon.status, 401);
    assert.equal(user.status, 403);
    assert.equal(await RuleConfig.countDocuments(), 0);
});

test('PUT /rules returns 400 for invalid input and leaves config unchanged', async (t) => {
    const url = await start(t);

    assert.equal((await put(url, 'admin', { fan_temp_threshold: 150 })).status, 400);
    assert.equal((await put(url, 'admin', { fan_temp_threshold: 60 })).status, 400);
    assert.equal((await put(url, 'admin', { mode: 'semi' })).status, 400);
    assert.equal((await put(url, 'admin', { unknown: 1 })).status, 400);

    const stored = await RuleConfig.findOne();
    assert.equal(stored.fan_temp_threshold, 45);
});

test('PUT /rules lets admin update, merges partial updates and keeps exactly one document', async (t) => {
    const url = await start(t);

    const first = await put(url, 'admin', { fan_temp_threshold: 30, mode: 'manual' });
    const second = await put(url, 'admin', { humidity_alert_threshold: 70, fan_rule_enabled: false });
    const third = await put(url, 'admin', { critical_temp_threshold: 80 });

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(third.status, 200);
    assert.equal(await RuleConfig.countDocuments(), 1);
    const stored = await RuleConfig.findOne();
    assert.equal(stored.fan_temp_threshold, 30);
    assert.equal(stored.mode, 'manual');
    assert.equal(stored.humidity_alert_threshold, 70);
    assert.equal(stored.fan_rule_enabled, false);
    assert.equal(stored.critical_temp_threshold, 80);
});

test('concurrent first calls to getRuleConfig create exactly one document', async () => {
    const configs = await Promise.all(Array.from({ length: 10 }, () => getRuleConfig()));

    assert.equal(await RuleConfig.countDocuments(), 1);
    assert.ok(configs.every((c) => c._id.equals(configs[0]._id)));
});

test('getRuleConfig adopts a legacy document without the singleton key and keeps its thresholds', async () => {
    await RuleConfig.collection.insertOne({ fan_temp_threshold: 40, critical_temp_threshold: 48 });

    const config = await getRuleConfig();

    assert.equal(config.fan_temp_threshold, 40);
    assert.equal(await RuleConfig.countDocuments(), 1);
    assert.equal((await RuleConfig.collection.findOne()).singleton, RuleConfig.RULE_CONFIG_SINGLETON);
    assert.equal((await getRuleConfig())._id.toString(), config._id.toString());
});

// ---- nhật ký thao tác ----
test('PUT /rules writes a rules.update audit entry with only the changed fields old -> new', async (t) => {
    const url = await start(t);

    await put(url, 'admin', { fan_temp_threshold: 40, mode: 'auto' });
    const entries = await AuditLog.find({ action: 'rules.update' }).lean();

    assert.equal(entries.length, 1);
    assert.equal(entries[0].actor, ADMIN_NAME);
    assert.deepEqual(entries[0].detail, { fan_temp_threshold: { from: 45, to: 40 } });
});

test('PUT /rules writes no audit entry when nothing changes or the input is invalid', async (t) => {
    const url = await start(t);

    await put(url, 'admin', { fan_temp_threshold: 45 });
    await put(url, 'admin', { fan_temp_threshold: 150 });

    assert.equal(await AuditLog.countDocuments(), 0);
});

test('PUT /rules still succeeds and logs the error when the audit write fails', async (t) => {
    const url = await start(t);
    mock.method(AuditLog, 'create', async () => { throw new Error('audit-down'); });
    const logged = mock.method(console, 'error', () => {});
    t.after(() => mock.restoreAll());

    const res = await put(url, 'admin', { fan_temp_threshold: 40 });

    assert.equal(res.status, 200);
    assert.equal((await res.json()).fan_temp_threshold, 40);
    assert.deepEqual(logged.mock.calls[0].arguments, ['Loi ghi nhat ky thao tac:', 'audit-down']);
});

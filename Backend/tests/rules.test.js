const test = require('node:test');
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
const RuleConfig = require('../models/RuleConfig');
const { getRuleConfig } = require('../services/ruleEngine');

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await RuleConfig.init();
});
test.after(async () => { await mongoose.disconnect(); });
test.afterEach(async () => { await RuleConfig.deleteMany({}); });

const start = async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}/api/rules`;
};

const auth = (role) => ({
    Authorization: `Bearer ${jwt.sign({ userId: 'x', role }, process.env.JWT_SECRET)}`,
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

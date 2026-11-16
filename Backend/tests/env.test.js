const test = require('node:test');
const assert = require('node:assert/strict');
const loadConfig = require('../config/loadConfig');

const validEnv = () => ({
    MONGO_URI: 'mongodb://localhost/test',
    JWT_SECRET: 'secret',
    MQTT_URL: 'mqtts://broker:8883',
    MQTT_USER: 'user',
    MQTT_PASS: 'pass'
});

for (const name of Object.keys(validEnv())) {
    test(`throws naming ${name} when it is missing`, () => {
        const env = validEnv();
        delete env[name];
        assert.throws(() => loadConfig(env), new RegExp(name));
    });
}

test('throws when a required variable is empty', () => {
    const env = { ...validEnv(), JWT_SECRET: '' };
    assert.throws(() => loadConfig(env), /JWT_SECRET/);
});

test('lists every missing variable in one error', () => {
    assert.throws(() => loadConfig({}), /MONGO_URI.*JWT_SECRET.*MQTT_URL.*MQTT_USER.*MQTT_PASS/);
});

test('defaults PORT to 3000', () => {
    assert.equal(loadConfig(validEnv()).PORT, 3000);
});

test('overrides PORT from env', () => {
    assert.equal(loadConfig({ ...validEnv(), PORT: '8080' }).PORT, 8080);
});

test('returns all values on the happy path', () => {
    const config = loadConfig(validEnv());
    assert.equal(config.MONGO_URI, 'mongodb://localhost/test');
    assert.equal(config.MQTT_PASS, 'pass');
});

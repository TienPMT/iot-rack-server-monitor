const test = require('node:test');
const assert = require('node:assert/strict');
const { validateTelemetry } = require('../utils/telemetryValidator');
const SensorData = require('../models/SensorData');

const valid = (over = {}) => ({ temperature: 30, humidity: 50, water_leak: false, ...over });

test('accepts a normal reading', () => {
    assert.deepEqual(validateTelemetry(valid()), { ok: true, errors: [] });
});

test('accepts boundary values', () => {
    for (const [temperature, humidity] of [[-40, 0], [80, 100]]) {
        assert.equal(validateTelemetry(valid({ temperature, humidity })).ok, true);
    }
});

test('rejects values just outside the range', () => {
    assert.equal(validateTelemetry(valid({ temperature: -40.1 })).ok, false);
    assert.equal(validateTelemetry(valid({ temperature: 80.1 })).ok, false);
    assert.equal(validateTelemetry(valid({ humidity: -0.1 })).ok, false);
    assert.equal(validateTelemetry(valid({ humidity: 100.1 })).ok, false);
});

test('rejects NaN, Infinity and strings', () => {
    for (const bad of [NaN, Infinity, -Infinity, '30', null]) {
        assert.equal(validateTelemetry(valid({ temperature: bad })).ok, false);
        assert.equal(validateTelemetry(valid({ humidity: bad })).ok, false);
    }
});

test('rejects missing fields and reports each one', () => {
    const result = validateTelemetry({});
    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 3);
});

test('rejects water_leak that is not a boolean', () => {
    for (const bad of ['false', 'true', 0, 1, null]) {
        assert.equal(validateTelemetry(valid({ water_leak: bad })).ok, false);
    }
    assert.equal(validateTelemetry(valid({ water_leak: true })).ok, true);
});

test('rejects non-object payloads', () => {
    for (const bad of [null, undefined, 42, 'text', true, []]) {
        assert.equal(validateTelemetry(bad).ok, false);
    }
});

test('errors never contain the raw value', () => {
    const { errors } = validateTelemetry(valid({ temperature: 'SECRET-123' }));
    assert.ok(!errors.join(' ').includes('SECRET-123'));
});

test('SensorData has a 90-day TTL index on timestamp', () => {
    const ttl = SensorData.schema.indexes().find(([fields]) => fields.timestamp === 1);
    assert.equal(ttl[1].expireAfterSeconds, 90 * 24 * 60 * 60);
});

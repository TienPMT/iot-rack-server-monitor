const test = require('node:test');
const assert = require('node:assert/strict');
const { createTelemetryWatch, TELEMETRY_SILENCE_MS } = require('../services/telemetryWatch');

const T0 = new Date('2026-11-20T00:00:00Z').getTime();
const MINUTE_MS = 60 * 1000;

// Đồng hồ giả + logger ghi lại từng dòng theo mức để kiểm tra số lần log
const setup = () => {
    let clock = T0;
    const logs = { error: [], warn: [], log: [] };
    const logger = {
        error: (...args) => logs.error.push(args.join(' ')),
        warn: (...args) => logs.warn.push(args.join(' ')),
        log: (...args) => logs.log.push(args.join(' '))
    };
    const watch = createTelemetryWatch({ now: () => clock, logger });
    const advance = (ms) => { clock += ms; };
    const record = (sensorError = null) => watch.recordTelemetry({ at: new Date(clock), sensorError });
    return { watch, logs, advance, record };
};

test('snapshot right after startup is not stale and has no telemetry', () => {
    const { watch } = setup();
    assert.deepEqual(watch.getSnapshot(), { last_telemetry_at: null, telemetry_stale: false, sensor_error: null });
});

test('startup grace: no alarm until the silence threshold has passed since startup', () => {
    const { watch, logs, advance } = setup();
    advance(TELEMETRY_SILENCE_MS);
    watch.check();
    assert.equal(watch.getSnapshot().telemetry_stale, false);
    assert.equal(logs.error.length, 0);

    advance(1);
    watch.check();
    assert.equal(watch.getSnapshot().telemetry_stale, true);
    assert.equal(logs.error.length, 1);
});

test('snapshot reports the last packet time and is fresh within the threshold', () => {
    const { watch, advance, record } = setup();
    record();
    const at = new Date(T0);
    advance(TELEMETRY_SILENCE_MS);
    assert.deepEqual(watch.getSnapshot(), { last_telemetry_at: at, telemetry_stale: false, sensor_error: null });
});

test('silent episode is logged once with the minutes since the last packet', () => {
    const { watch, logs, advance, record } = setup();
    record();
    advance(3 * MINUTE_MS);
    watch.check();
    advance(MINUTE_MS);
    watch.check();

    assert.equal(watch.getSnapshot().telemetry_stale, true);
    assert.equal(logs.error.length, 1);
    assert.match(logs.error[0], /3 phut/);
});

test('telemetry after a silent episode logs one recovery with the gap and clears stale', () => {
    const { watch, logs, advance, record } = setup();
    record();
    advance(5 * MINUTE_MS);
    watch.check();
    record();
    record();

    assert.equal(watch.getSnapshot().telemetry_stale, false);
    const recoveries = logs.log.filter((line) => line.includes('phuc hoi'));
    assert.equal(recoveries.length, 1);
    assert.match(recoveries[0], /5 phut/);
});

test('a second silent episode is logged again after recovery', () => {
    const { watch, logs, advance, record } = setup();
    record();
    advance(3 * MINUTE_MS);
    watch.check();
    record();
    advance(3 * MINUTE_MS);
    watch.check();
    assert.equal(logs.error.length, 2);
});

test('normal packet without an earlier episode logs nothing', () => {
    const { logs, record } = setup();
    record();
    assert.deepEqual(logs, { error: [], warn: [], log: [] });
});

test('sensor-error episode logs once at start and once at end', () => {
    const { watch, logs, record } = setup();
    record('dht22');
    record('dht22');
    record('dht22');
    assert.equal(logs.warn.length, 1);
    assert.match(logs.warn[0], /dht22/);
    assert.equal(watch.getSnapshot().sensor_error, 'dht22');

    record();
    record();
    const ends = logs.log.filter((line) => line.includes('dht22'));
    assert.equal(ends.length, 1);
    assert.equal(watch.getSnapshot().sensor_error, null);
});

test('default sensorError is treated as a normal packet', () => {
    const { watch } = setup();
    watch.recordTelemetry({ at: new Date(T0) });
    assert.equal(watch.getSnapshot().sensor_error, null);
});

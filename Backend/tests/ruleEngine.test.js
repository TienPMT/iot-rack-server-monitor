const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost:27017/rack_server_monitor_test',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const { decideCommands } = require('../services/ruleEngine');
const { createControlPublisher, CONTROL_TOPIC } = require('../services/controlPublisher');
const { validateRuleUpdate } = require('../utils/ruleValidator');

const config = (overrides = {}) => ({
    fan_temp_threshold: 45,
    critical_temp_threshold: 50,
    humidity_alert_threshold: 85,
    fan_rule_enabled: true,
    leak_alarm_enabled: true,
    humidity_alarm_enabled: true,
    critical_power_enabled: true,
    mode: 'auto',
    ...overrides
});
const reading = (overrides = {}) => ({ temperature: 30, humidity: 50, water_leak: false, ...overrides });

test('decideCommands returns all-safe commands for normal readings', () => {
    assert.deepEqual(decideCommands(reading(), config()), { fan: 'OFF', alarm: 'OFF', power: 'ON' });
});

test('decideCommands turns fan ON when temperature is over the fan threshold', () => {
    assert.equal(decideCommands(reading({ temperature: 45.1 }), config()).fan, 'ON');
});

test('decideCommands treats temperature equal to the threshold as not over', () => {
    const cmds = decideCommands(reading({ temperature: 45, humidity: 85 }), config());
    assert.deepEqual(cmds, { fan: 'OFF', alarm: 'OFF', power: 'ON' });
});

test('decideCommands turns alarm ON on water leak', () => {
    assert.equal(decideCommands(reading({ water_leak: true }), config()).alarm, 'ON');
});

test('decideCommands turns alarm ON when humidity is over the threshold', () => {
    assert.equal(decideCommands(reading({ humidity: 85.5 }), config()).alarm, 'ON');
});

test('decideCommands turns power OFF only when over critical temperature AND leak', () => {
    assert.equal(decideCommands(reading({ temperature: 51, water_leak: true }), config()).power, 'OFF');
    assert.equal(decideCommands(reading({ temperature: 51 }), config()).power, 'ON');
    assert.equal(decideCommands(reading({ temperature: 50, water_leak: true }), config()).power, 'ON');
});

test('decideCommands ignores a rule whose enabled flag is false', () => {
    const data = reading({ temperature: 60, humidity: 99, water_leak: true });
    const off = config({
        fan_rule_enabled: false, leak_alarm_enabled: false, humidity_alarm_enabled: false, critical_power_enabled: false
    });
    assert.deepEqual(decideCommands(data, off), { fan: 'OFF', alarm: 'OFF', power: 'ON' });
});

test('decideCommands keeps the alarm ON from humidity when only the leak rule is disabled', () => {
    const cmds = decideCommands(reading({ humidity: 90, water_leak: true }), config({ leak_alarm_enabled: false }));
    assert.equal(cmds.alarm, 'ON');
});

// Gói lỗi cảm biến: không biết nhiệt độ thì bỏ khoá fan/power (publishControl giữ lệnh trước), luật rò nước vẫn chạy.
test('decideCommands without temperature omits fan and power so the previous command is kept', () => {
    for (const temperature of [undefined, null, NaN]) {
        const cmds = decideCommands({ humidity: 50, water_leak: true, temperature }, config({ fan_temp_threshold: -100, critical_temp_threshold: -50 }));
        assert.deepEqual(cmds, { alarm: 'ON' }, String(temperature));
    }
});

test('decideCommands for a leak-only sensor-error packet', () => {
    const table = [
        [{ water_leak: true, sensor_error: 'dht22' }, { alarm: 'ON' }],
        [{ water_leak: false, sensor_error: 'dht22' }, { alarm: 'OFF' }]
    ];
    for (const [payload, expected] of table) {
        assert.deepEqual(decideCommands(payload, config({ humidity_alert_threshold: 0 })), expected, JSON.stringify(payload));
    }
});

test('decideCommands without humidity: humidity alarm does not fire, temperature rules still do', () => {
    const cmds = decideCommands({ temperature: 60, humidity: null, water_leak: false }, config({ humidity_alert_threshold: 0 }));
    assert.deepEqual(cmds, { fan: 'ON', alarm: 'OFF', power: 'ON' });
});

test('decideCommands returns null in manual mode', () => {
    assert.equal(decideCommands(reading({ temperature: 99 }), config({ mode: 'manual' })), null);
});

const fakeClient = () => {
    const calls = [];
    return { calls, publish: (topic, payload, opts, cb) => { calls.push({ topic, payload: JSON.parse(payload), opts }); cb(null); } };
};

// cmd_id/sent_at (U7) đổi theo từng lần gửi nên so sánh riêng phần lệnh
const withoutTracking = ({ cmd_id, sent_at, ...commands }) => commands;

test('publishControl publishes first command with qos 1 and retain', () => {
    const client = fakeClient();
    const { publishControl } = createControlPublisher(() => client);

    assert.equal(publishControl({ fan: 'ON', alarm: 'OFF', power: 'ON' }, 'auto'), true);

    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].topic, CONTROL_TOPIC);
    assert.deepEqual(client.calls[0].opts, { qos: 1, retain: true });
    assert.deepEqual(withoutTracking(client.calls[0].payload), { fan: 'ON', alarm: 'OFF', power: 'ON' });
});

test('publishControl does not republish identical commands but publishes changed ones', () => {
    const client = fakeClient();
    const { publishControl } = createControlPublisher(() => client);
    const cmds = { fan: 'ON', alarm: 'OFF', power: 'ON' };

    publishControl(cmds, 'auto');
    assert.equal(publishControl({ ...cmds }, 'auto'), false);
    assert.equal(publishControl({ ...cmds, alarm: 'ON' }, 'auto'), true);

    assert.equal(client.calls.length, 2);
});

test('publishControl merges partial manual commands with the last known state', () => {
    const client = fakeClient();
    const { publishControl } = createControlPublisher(() => client);
    publishControl({ fan: 'ON', alarm: 'ON', power: 'OFF' }, 'auto');

    publishControl({ fan: 'OFF' }, 'manual');

    assert.deepEqual(withoutTracking(client.calls[1].payload), { fan: 'OFF', alarm: 'ON', power: 'OFF' });
});

test('publishControl keeps a running fan ON when a sensor-error command omits fan and power', () => {
    const client = fakeClient();
    const { publishControl } = createControlPublisher(() => client);
    publishControl(decideCommands(reading({ temperature: 60 }), config()), 'auto');

    assert.equal(publishControl(decideCommands({ water_leak: false, sensor_error: 'dht22' }, config()), 'auto'), false);
    publishControl(decideCommands({ water_leak: true, sensor_error: 'dht22' }, config()), 'auto');

    assert.equal(client.calls.length, 2);
    assert.deepEqual(withoutTracking(client.calls[1].payload), { fan: 'ON', alarm: 'ON', power: 'ON' });
});

test('publishControl retries after a publish error and returns false without a client', () => {
    const failing = { publish: (t, p, o, cb) => cb(new Error('boom')) };
    const { publishControl } = createControlPublisher(() => failing);
    const cmds = { fan: 'ON', alarm: 'OFF', power: 'ON' };
    const originalError = console.error;
    console.error = () => {};
    try {
        assert.equal(publishControl(cmds), true);
        assert.equal(publishControl(cmds), true);
        assert.equal(createControlPublisher(() => null).publishControl(cmds), false);
    } finally {
        console.error = originalError;
    }
});

test('validateRuleUpdate accepts a valid full update', () => {
    const body = { fan_temp_threshold: 40, critical_temp_threshold: 60, humidity_alert_threshold: 70, mode: 'manual', fan_rule_enabled: false };
    const { errors, value } = validateRuleUpdate(body, config());
    assert.deepEqual(errors, []);
    assert.deepEqual(value, body);
});

test('validateRuleUpdate accepts boundary values 0 and 100', () => {
    const { errors } = validateRuleUpdate({ fan_temp_threshold: 0, critical_temp_threshold: 100, humidity_alert_threshold: 100 }, config());
    assert.deepEqual(errors, []);
});

test('validateRuleUpdate rejects out-of-range, non-numeric and NaN thresholds', () => {
    for (const bad of [-1, 101, '40', null, NaN, Infinity]) {
        assert.ok(validateRuleUpdate({ humidity_alert_threshold: bad }, config()).errors.length > 0, String(bad));
    }
});

test('validateRuleUpdate rejects fan threshold not below critical, including equal', () => {
    assert.ok(validateRuleUpdate({ fan_temp_threshold: 50, critical_temp_threshold: 50 }, config()).errors.length > 0);
    assert.ok(validateRuleUpdate({ fan_temp_threshold: 55, critical_temp_threshold: 50 }, config()).errors.length > 0);
});

test('validateRuleUpdate checks a partial update against the current config', () => {
    assert.ok(validateRuleUpdate({ fan_temp_threshold: 60 }, config()).errors.length > 0);
    assert.ok(validateRuleUpdate({ critical_temp_threshold: 40 }, config()).errors.length > 0);
    assert.deepEqual(validateRuleUpdate({ fan_temp_threshold: 30 }, config()).errors, []);
});

test('validateRuleUpdate rejects non-boolean flags and invalid mode', () => {
    assert.ok(validateRuleUpdate({ fan_rule_enabled: 'true' }, config()).errors.length > 0);
    assert.ok(validateRuleUpdate({ leak_alarm_enabled: 1 }, config()).errors.length > 0);
    assert.ok(validateRuleUpdate({ mode: 'semi' }, config()).errors.length > 0);
});

test('validateRuleUpdate rejects unknown fields, empty body and non-object body', () => {
    assert.ok(validateRuleUpdate({ _id: 'x' }, config()).errors.length > 0);
    assert.ok(validateRuleUpdate({}, config()).errors.length > 0);
    assert.ok(validateRuleUpdate(null, config()).errors.length > 0);
    assert.ok(validateRuleUpdate([1], config()).errors.length > 0);
});

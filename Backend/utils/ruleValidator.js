const { RULE_MODES } = require('../models/RuleConfig');
const NUMBER_FIELDS = ['fan_temp_threshold', 'critical_temp_threshold', 'humidity_alert_threshold'];
const BOOLEAN_FIELDS = ['fan_rule_enabled', 'leak_alarm_enabled', 'humidity_alarm_enabled', 'critical_power_enabled'];
const MIN_THRESHOLD = 0;
const MAX_THRESHOLD = 100;

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Kiểm tra body của PUT /api/rules. Trường lạ bị từ chối (400) để lỗi gõ sai tên không bị bỏ qua âm thầm.
 * Cập nhật một phần được gộp với cấu hình hiện tại rồi mới kiểm tra fan < critical.
 * @returns {{ errors: string[], value: object }} value chỉ chứa các trường hợp lệ người dùng gửi lên.
 */
const validateRuleUpdate = (body, current) => {
    if (!isPlainObject(body) || Object.keys(body).length === 0) {
        return { errors: ['Body phải là object có ít nhất một trường.'], value: {} };
    }

    const allowed = [...NUMBER_FIELDS, ...BOOLEAN_FIELDS, 'mode'];
    const errors = Object.keys(body)
        .filter((key) => !allowed.includes(key))
        .map((key) => `Trường không hợp lệ: ${key}`);
    const value = {};

    for (const field of NUMBER_FIELDS) {
        if (!(field in body)) continue;
        const n = body[field];
        if (typeof n !== 'number' || !Number.isFinite(n) || n < MIN_THRESHOLD || n > MAX_THRESHOLD) {
            errors.push(`${field} phải là số từ ${MIN_THRESHOLD} đến ${MAX_THRESHOLD}.`);
        } else {
            value[field] = n;
        }
    }

    for (const field of BOOLEAN_FIELDS) {
        if (!(field in body)) continue;
        if (typeof body[field] !== 'boolean') {
            errors.push(`${field} phải là true hoặc false.`);
        } else {
            value[field] = body[field];
        }
    }

    if ('mode' in body) {
        if (!RULE_MODES.includes(body.mode)) {
            errors.push(`mode phải là một trong: ${RULE_MODES.join(', ')}.`);
        } else {
            value.mode = body.mode;
        }
    }

    const merged = { ...current, ...value };
    if (errors.length === 0 && !(merged.fan_temp_threshold < merged.critical_temp_threshold)) {
        errors.push('fan_temp_threshold phải nhỏ hơn critical_temp_threshold.');
    }

    return { errors, value };
};

module.exports = { validateRuleUpdate };

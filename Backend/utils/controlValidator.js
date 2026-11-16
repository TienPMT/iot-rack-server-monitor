const CONTROL_FIELDS = ['fan', 'alarm'];
const CONTROL_VALUES = ['ON', 'OFF'];

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Kiểm tra body của POST /api/control. Chỉ cho fan/alarm, mỗi trường đúng "ON" hoặc "OFF".
 * `power` cố ý không được phép: firmware bỏ qua nó nên web không điều khiển được.
 * @returns {{ errors: string[], value: object }} value chỉ chứa các trường hợp lệ.
 */
const validateControl = (body) => {
    if (!isPlainObject(body) || Object.keys(body).length === 0) {
        return { errors: ['Body phải là object có ít nhất một trong các trường: fan, alarm.'], value: {} };
    }

    const errors = Object.keys(body)
        .filter((key) => !CONTROL_FIELDS.includes(key))
        .map((key) => `Trường không hợp lệ: ${key}`);
    const value = {};

    for (const field of CONTROL_FIELDS) {
        if (!(field in body)) continue;
        if (!CONTROL_VALUES.includes(body[field])) {
            errors.push(`${field} phải là một trong: ${CONTROL_VALUES.join(', ')}.`);
        } else {
            value[field] = body[field];
        }
    }

    return { errors, value };
};

module.exports = { validateControl, CONTROL_FIELDS };

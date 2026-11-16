// Dải đo của DHT22 (datasheet): nhiệt độ -40..80 °C, độ ẩm 0..100 %RH.
const TEMPERATURE_MIN_C = -40;
const TEMPERATURE_MAX_C = 80;
const HUMIDITY_MIN_PERCENT = 0;
const HUMIDITY_MAX_PERCENT = 100;

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

const checkRange = (value, field, min, max, errors) => {
    if (!isFiniteNumber(value)) {
        errors.push(`${field} phai la so huu han`);
    } else if (value < min || value > max) {
        errors.push(`${field} ngoai khoang ${min}..${max}`);
    }
};

// Kiểm tra payload telemetry; chỉ trả danh sách lỗi, không chứa giá trị thô.
const validateTelemetry = (payload) => {
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, errors: ['payload phai la object'] };
    }
    const errors = [];
    checkRange(payload.temperature, 'temperature', TEMPERATURE_MIN_C, TEMPERATURE_MAX_C, errors);
    checkRange(payload.humidity, 'humidity', HUMIDITY_MIN_PERCENT, HUMIDITY_MAX_PERCENT, errors);
    if (typeof payload.water_leak !== 'boolean') {
        errors.push('water_leak phai la boolean');
    }
    return { ok: errors.length === 0, errors };
};

module.exports = { validateTelemetry };

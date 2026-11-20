// Dải đo của DHT22 (datasheet): nhiệt độ -40..80 °C, độ ẩm 0..100 %RH.
const TEMPERATURE_MIN_C = -40;
const TEMPERATURE_MAX_C = 80;
const HUMIDITY_MIN_PERCENT = 0;
const HUMIDITY_MAX_PERCENT = 100;

// Cảm biến firmware được phép báo lỗi (gói chỉ còn water_leak + sensor_error).
const ALLOWED_SENSOR_ERRORS = Object.freeze(['dht22']);

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isAbsent = (value) => value === undefined || value === null;
// sensor_error null/thiếu = gói đo bình thường (firmware hoặc client có thể gửi null).
const isSensorErrorPacket = (payload) => !isAbsent(payload.sensor_error);

const checkRange = (value, field, min, max, errors) => {
    if (!isFiniteNumber(value)) {
        errors.push(`${field} phai la so huu han`);
    } else if (value < min || value > max) {
        errors.push(`${field} ngoai khoang ${min}..${max}`);
    }
};

const checkWaterLeak = (payload, errors) => {
    if (typeof payload.water_leak !== 'boolean') {
        errors.push('water_leak phai la boolean');
    }
};

// Gói lỗi cảm biến không được kèm số đo: có cả hai thì không biết tin bên nào nên từ chối.
const checkSensorErrorPacket = (payload, errors) => {
    if (!ALLOWED_SENSOR_ERRORS.includes(payload.sensor_error)) {
        errors.push(`sensor_error chi nhan: ${ALLOWED_SENSOR_ERRORS.join(', ')}`);
    }
    if (!isAbsent(payload.temperature) || !isAbsent(payload.humidity)) {
        errors.push('goi sensor_error khong duoc kem temperature/humidity');
    }
};

/**
 * Kiểm tra payload telemetry; chỉ trả danh sách lỗi, không chứa giá trị thô.
 * Hai dạng hợp lệ: gói đo {temperature, humidity, water_leak} và gói lỗi cảm biến {water_leak, sensor_error}.
 */
const validateTelemetry = (payload) => {
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, errors: ['payload phai la object'] };
    }
    const errors = [];
    if (!isSensorErrorPacket(payload)) {
        checkRange(payload.temperature, 'temperature', TEMPERATURE_MIN_C, TEMPERATURE_MAX_C, errors);
        checkRange(payload.humidity, 'humidity', HUMIDITY_MIN_PERCENT, HUMIDITY_MAX_PERCENT, errors);
    } else {
        checkSensorErrorPacket(payload, errors);
    }
    checkWaterLeak(payload, errors);
    return { ok: errors.length === 0, errors };
};

module.exports = { validateTelemetry, isSensorErrorPacket, ALLOWED_SENSOR_ERRORS };

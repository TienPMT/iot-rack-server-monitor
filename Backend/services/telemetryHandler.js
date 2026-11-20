const SensorData = require('../models/SensorData');
const { evaluateRules } = require('./ruleEngine');
const { validateTelemetry } = require('../utils/telemetryValidator');

const SENSOR_ERROR_LOG = (sensor) => `Canh bao: cam bien ${sensor} loi, van luu trang thai ro nuoc`;

// Gói lỗi cảm biến lưu nhiệt độ/độ ẩm = null (không bỏ trống) để mọi bản ghi lịch sử có cùng các khoá.
const toSensorDoc = (payload) => {
    if (payload.sensor_error === undefined) {
        return { temperature: payload.temperature, humidity: payload.humidity, water_leak: payload.water_leak };
    }
    return { temperature: null, humidity: null, water_leak: payload.water_leak, sensor_error: payload.sensor_error };
};

/**
 * Xử lý một message rack01/telemetry: kiểm tra, lưu SensorData rồi chạy rule engine.
 * Trả true nếu đã lưu, false nếu bỏ qua (JSON hỏng, sai dải/kiểu) hoặc lỗi.
 */
const handleTelemetry = async (message) => {
    try {
        const payload = JSON.parse(message.toString());

        // Bỏ qua dữ liệu sai dải/kiểu trước khi lưu và trước rule engine
        const { ok, errors } = validateTelemetry(payload);
        if (!ok) {
            console.warn('Bo qua telemetry khong hop le:', errors.join('; '));
            return false;
        }
        // Một dòng mỗi gói (5 s/lần như gói thường) và không cần nhớ trạng thái; cảnh báo im lặng theo đợt thuộc F2.
        if (payload.sensor_error === undefined) {
            console.log('Nhan duoc du lieu moi:', payload);
        } else {
            console.warn(SENSOR_ERROR_LOG(payload.sensor_error));
        }

        await new SensorData(toSensorDoc(payload)).save();
        console.log('Da luu thanh cong vao CSDL!');

        // Kích hoạt Rule Engine ngay sau khi có dữ liệu mới
        await evaluateRules(payload);
        return true;
    } catch (error) {
        console.error('Loi xu ly du lieu:', error.message);
        return false;
    }
};

module.exports = { handleTelemetry, SENSOR_ERROR_LOG };

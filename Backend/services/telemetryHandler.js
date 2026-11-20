const SensorData = require('../models/SensorData');
const { evaluateRules } = require('./ruleEngine');
const { validateTelemetry, isSensorErrorPacket } = require('../utils/telemetryValidator');
const { telemetryWatch } = require('./telemetryWatch');

// Gói lỗi cảm biến lưu nhiệt độ/độ ẩm = null (không bỏ trống) để mọi bản ghi lịch sử có cùng các khoá.
const toSensorDoc = (payload) => {
    if (!isSensorErrorPacket(payload)) {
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
        // Lỗi cảm biến không log mỗi gói: telemetryWatch log một lần lúc bắt đầu và lúc hết đợt lỗi
        if (!isSensorErrorPacket(payload)) {
            console.log('Nhan duoc du lieu moi:', payload);
        }

        const saved = await new SensorData(toSensorDoc(payload)).save();
        console.log('Da luu thanh cong vao CSDL!');
        // Chỉ ghi nhận sau khi lưu thành công: DB lỗi thì cảnh báo hiện là "im lặng", cố ý vì dữ liệu không được lưu.
        telemetryWatch.recordTelemetry({ at: saved.timestamp, sensorError: payload.sensor_error ?? null });

        // Kích hoạt Rule Engine ngay sau khi có dữ liệu mới
        await evaluateRules(payload);
        return true;
    } catch (error) {
        console.error('Loi xu ly du lieu:', error.message);
        return false;
    }
};

module.exports = { handleTelemetry };

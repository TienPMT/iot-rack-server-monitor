const mongoose = require('mongoose');

// 90 ngày (không phải 30): dữ liệu import tháng 10 phải còn tới buổi bảo vệ.
const SENSOR_DATA_TTL_SECONDS = 90 * 24 * 60 * 60;

const sensorSchema = new mongoose.Schema({
    temperature: Number,
    humidity: Number,
    water_leak: Boolean,
    timestamp: { type: Date, default: Date.now }
});

sensorSchema.index({ timestamp: 1 }, { expireAfterSeconds: SENSOR_DATA_TTL_SECONDS });

module.exports = mongoose.model('SensorData', sensorSchema);
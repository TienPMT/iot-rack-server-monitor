const mongoose = require('mongoose');

const STATUS_TTL_SECONDS = 30 * 24 * 60 * 60;

// Mỗi lần ESP32 đổi trạng thái online/offline (từ topic rack01/status) là một sự kiện.
const deviceStatusEventSchema = new mongoose.Schema({
    status: { type: String, enum: ['online', 'offline'], required: true },
    at: { type: Date, required: true },
    offline_duration_ms: { type: Number, default: null }, // chỉ có ở sự kiện online sau offline
    created_at: { type: Date, default: Date.now, expires: STATUS_TTL_SECONDS }
});

module.exports = mongoose.model('DeviceStatusEvent', deviceStatusEventSchema);

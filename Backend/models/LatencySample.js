const mongoose = require('mongoose');

const LATENCY_TTL_SECONDS = 30 * 24 * 60 * 60;

// Lệnh fan/alarm/power đã gửi; mẫu cũ (trước khi lưu lịch sử lệnh) không có trường này.
const commandsSchema = new mongoose.Schema({
    fan: { type: String, enum: ['ON', 'OFF'], required: true },
    alarm: { type: String, enum: ['ON', 'OFF'], required: true },
    power: { type: String, enum: ['ON', 'OFF'], required: true }
}, { _id: false });

// Mỗi lệnh điều khiển đã gửi là một mẫu; acked_at/latency_ms null cho tới khi ESP32 gửi ack.
const latencySampleSchema = new mongoose.Schema({
    cmd_id: { type: String, required: true, unique: true },
    source: { type: String, default: 'auto' },
    sent_at: { type: Number, required: true }, // ms
    acked_at: { type: Number, default: null }, // ms
    latency_ms: { type: Number, default: null },
    commands: { type: commandsSchema, default: null },
    actor: { type: String, default: null }, // username của lệnh tay, null với lệnh tự động
    created_at: { type: Date, default: Date.now, expires: LATENCY_TTL_SECONDS }
});

module.exports = mongoose.model('LatencySample', latencySampleSchema);

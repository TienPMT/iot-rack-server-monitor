const mongoose = require('mongoose');

const LATENCY_TTL_SECONDS = 30 * 24 * 60 * 60;

// Mỗi lệnh điều khiển đã gửi là một mẫu; acked_at/latency_ms null cho tới khi ESP32 gửi ack.
const latencySampleSchema = new mongoose.Schema({
    cmd_id: { type: String, required: true, unique: true },
    source: { type: String, default: 'auto' },
    sent_at: { type: Number, required: true }, // ms
    acked_at: { type: Number, default: null }, // ms
    latency_ms: { type: Number, default: null },
    created_at: { type: Date, default: Date.now, expires: LATENCY_TTL_SECONDS }
});

module.exports = mongoose.model('LatencySample', latencySampleSchema);

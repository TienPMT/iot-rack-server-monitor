const LatencySample = require('../models/LatencySample');

// Lệnh chưa có ack sau ngần này mới tính là mất (tránh đếm lệnh vừa gửi)
const ACK_TIMEOUT_MS = 10 * 1000;

const recordSent = async ({ cmd_id, source, sent_at, commands = null, actor = null }) => {
    try {
        await LatencySample.create({ cmd_id, source, sent_at, commands, actor });
    } catch (error) {
        console.error('Loi luu lenh da gui:', error.message);
    }
};

/** Ghép ack với lệnh đã gửi; ack sai định dạng, không biết hoặc trùng thì bỏ qua. Trả latency_ms hoặc null. */
const recordAck = async (payload, now = Date.now) => {
    const cmdId = payload && payload.cmd_id;
    if (typeof cmdId !== 'string' || cmdId.length === 0) {
        console.warn('Bo qua ack khong hop le');
        return null;
    }
    try {
        const sample = await LatencySample.findOne({ cmd_id: cmdId, acked_at: null });
        if (!sample) {
            console.warn('Bo qua ack khong khop lenh nao (hoac da ack):', cmdId);
            return null;
        }
        const ackedAt = now();
        sample.acked_at = ackedAt;
        sample.latency_ms = ackedAt - sample.sent_at;
        await sample.save();
        return sample.latency_ms;
    } catch (error) {
        console.error('Loi xu ly ack:', error.message);
        return null;
    }
};

module.exports = { recordSent, recordAck, ACK_TIMEOUT_MS };

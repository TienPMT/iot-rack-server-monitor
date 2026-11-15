const LatencySample = require('../models/LatencySample');
const { computeLatencyStats } = require('../utils/latencyStats');
const { ACK_TIMEOUT_MS } = require('../services/latencyService');

const HOUR_MS = 60 * 60 * 1000;
const RANGES_MS = { '1h': HOUR_MS, '24h': 24 * HOUR_MS, '7d': 7 * 24 * HOUR_MS };
const DEFAULT_RANGE = '24h';

const getLatency = async (req, res) => {
    const range = req.query.range === undefined ? DEFAULT_RANGE : req.query.range;
    if (!Object.hasOwn(RANGES_MS, range)) {
        return res.status(400).json({ message: 'range chi nhan 1h, 24h hoac 7d.' });
    }

    try {
        const now = Date.now();
        const samples = await LatencySample.find({ sent_at: { $gte: now - RANGES_MS[range] } }).lean();
        const acked = samples.filter((s) => s.latency_ms !== null).map((s) => s.latency_ms);
        const lost = samples.filter((s) => s.acked_at === null && now - s.sent_at > ACK_TIMEOUT_MS).length;
        res.json({ range, ...computeLatencyStats(acked), lost });
    } catch (error) {
        console.error('Loi lay thong ke do tre:', error.message);
        res.status(500).json({ message: 'Loi may chu.' });
    }
};

module.exports = { getLatency };

const SensorData = require('../models/SensorData');
const {
    MAX_HISTORY_POINTS, parseHistoryRange, historyWindowStart, bucketSizeMs, roundToTenth
} = require('../utils/historyRange');

const POINT_FIELDS = '-_id temperature humidity water_leak timestamp';

// Gom theo bucket ms bằng toán số nguyên ($toLong/$mod): chạy được trên mọi bản MongoDB, không cần $dateTrunc.
const downsample = async (since, rangeMs) => {
    const size = bucketSizeMs(rangeMs);
    const ts = { $toLong: '$timestamp' };
    const rows = await SensorData.aggregate([
        { $match: { timestamp: { $gte: since } } },
        { $group: {
            _id: { $subtract: [ts, { $mod: [ts, size] }] },
            temperature: { $avg: '$temperature' },
            humidity: { $avg: '$humidity' },
            water_leak: { $max: { $cond: [{ $eq: ['$water_leak', true] }, 1, 0] } }
        } },
        { $sort: { _id: 1 } }
    ]);
    return rows.map((r) => ({
        temperature: roundToTenth(r.temperature),
        humidity: roundToTenth(r.humidity),
        water_leak: r.water_leak === 1,
        timestamp: new Date(r._id)
    }));
};

const getHistoryInRange = async (rangeMs) => {
    const since = historyWindowStart(rangeMs);
    const filter = { timestamp: { $gte: since } };
    const count = await SensorData.countDocuments(filter);
    if (count > MAX_HISTORY_POINTS) return downsample(since, rangeMs);
    return SensorData.find(filter).select(POINT_FIELDS).sort({ timestamp: 1 }).lean();
};

const getHealth = (req, res) => {
    res.json({ status: 'OK', message: 'Backend Node.js đang hoạt động!' });
};

const getHistory = async (req, res) => {
    try {
        if (req.query.range === undefined) {
            const history = await SensorData.find().sort({ timestamp: -1 }).limit(50);
            return res.json(history);
        }
        const rangeMs = parseHistoryRange(req.query.range);
        if (rangeMs === null) {
            return res.status(400).json({ message: 'range chi nhan 1h, 24h hoac 7d.' });
        }
        res.json(await getHistoryInRange(rangeMs));
    } catch (error) {
        console.error('Loi truy xuat lich su:', error.message);
        res.status(500).json({ error: 'Lỗi truy xuất CSDL' });
    }
};

module.exports = { getHealth, getHistory };
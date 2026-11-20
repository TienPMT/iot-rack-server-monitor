const DeviceStatusEvent = require('../models/DeviceStatusEvent');
const { telemetryWatch } = require('../services/telemetryWatch');

const RECENT_EVENTS_LIMIT = 10;
const STATUS_UNKNOWN = 'unknown';

const getDeviceStatus = async (req, res) => {
    try {
        const events = await DeviceStatusEvent.find()
            .sort({ at: -1, _id: -1 })
            .limit(RECENT_EVENTS_LIMIT)
            .select('status at offline_duration_ms -_id')
            .lean();
        const latest = events[0];
        res.json({
            status: latest ? latest.status : STATUS_UNKNOWN,
            since: latest ? latest.at : null,
            events,
            ...telemetryWatch.getSnapshot()
        });
    } catch (error) {
        console.error('Loi lay trang thai thiet bi:', error.message);
        res.status(500).json({ message: 'Loi may chu.' });
    }
};

module.exports = { getDeviceStatus };

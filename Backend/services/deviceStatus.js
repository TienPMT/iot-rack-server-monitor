const DeviceStatusEvent = require('../models/DeviceStatusEvent');

const STATUS_ONLINE = 'online';
const STATUS_OFFLINE = 'offline';
const VALID_STATUSES = [STATUS_ONLINE, STATUS_OFFLINE];

// Pure: trả về sự kiện cần lưu hoặc null nếu trạng thái không hợp lệ / trùng sự kiện trước.
// `last` = { status, at } của sự kiện gần nhất (hoặc null); `at` là Date.
const buildStatusEvent = (last, rawStatus, at) => {
    const status = typeof rawStatus === 'string' ? rawStatus.trim() : '';
    if (!VALID_STATUSES.includes(status)) return null;
    if (last && last.status === status) return null;

    let offlineDuration = null;
    if (status === STATUS_ONLINE && last && last.status === STATUS_OFFLINE) {
        offlineDuration = Math.max(0, at.getTime() - new Date(last.at).getTime());
    }
    return { status, at, offline_duration_ms: offlineDuration };
};

// Ghi sự kiện; trả về document đã lưu hoặc null nếu bị bỏ qua.
const recordStatus = async (rawStatus, at = new Date()) => {
    const last = await DeviceStatusEvent.findOne().sort({ at: -1, _id: -1 }).lean();
    const event = buildStatusEvent(last, rawStatus, at);
    if (!event) {
        console.warn('Bo qua trang thai thiet bi khong hop le hoac trung lap');
        return null;
    }
    return DeviceStatusEvent.create(event);
};

module.exports = { buildStatusEvent, recordStatus, STATUS_ONLINE, STATUS_OFFLINE };

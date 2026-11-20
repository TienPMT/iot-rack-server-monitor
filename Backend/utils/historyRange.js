const HOUR_MS = 60 * 60 * 1000;
const HISTORY_RANGES_MS = { '1h': HOUR_MS, '24h': 24 * HOUR_MS, '7d': 7 * 24 * HOUR_MS };
const MAX_HISTORY_POINTS = 500;

// Chỉ nhận chuỗi: ?range[]=1h hay ?range[a]=1h sẽ thành mảng/object và bị từ chối.
const parseHistoryRange = (value) =>
    typeof value === 'string' && Object.hasOwn(HISTORY_RANGES_MS, value) ? HISTORY_RANGES_MS[value] : null;

const historyWindowStart = (rangeMs, now = Date.now()) => new Date(now - rangeMs);

// Bucket căn theo mốc epoch nên cửa sổ không trùng mốc có thể chạm thêm 1 bucket ở đầu:
// chia cho (maxPoints - 1) để tổng số bucket vẫn không quá MAX_HISTORY_POINTS.
const bucketSizeMs = (rangeMs, maxPoints = MAX_HISTORY_POINTS) => Math.ceil(rangeMs / (maxPoints - 1));

// Bucket chỉ có gói lỗi cảm biến cho $avg = null: giữ null, không làm tròn thành 0.
const roundToTenth = (value) => (value === null ? null : Math.round(value * 10) / 10);

module.exports = {
    HISTORY_RANGES_MS, MAX_HISTORY_POINTS, parseHistoryRange, historyWindowStart, bucketSizeMs, roundToTenth
};

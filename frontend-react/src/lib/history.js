import { formatOneDecimal, formatVnTime, formatVnDateTime, isFiniteNumber } from './format.js';

export const HISTORY_RANGES = ['realtime', '1h', '24h', '7d'];
export const RANGE_LABELS = { realtime: 'Realtime', '1h': '1 giờ', '24h': '24 giờ', '7d': '7 ngày' };
export const MAX_POINTS = 20;
export const HISTORY_EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
export const HISTORY_ERROR_MSG = 'Không tải được lịch sử';

export const EMPTY_SERIES = { labels: [], temps: [], hums: [], rows: [] };

// Bỏ hàng thiếu nhiệt độ/độ ẩm hợp lệ; số làm tròn 1 chữ số như bản cũ.
export function rowsToSeries(range, rows) {
  const fmt = range === '1h' ? formatVnTime : formatVnDateTime;
  const series = { labels: [], temps: [], hums: [], rows: [] };
  rows.forEach((r) => {
    if (!r || !isFiniteNumber(r.temperature) || !isFiniteNumber(r.humidity)) return;
    series.labels.push(fmt(r.timestamp));
    series.temps.push(Number(formatOneDecimal(r.temperature)));
    series.hums.push(Number(formatOneDecimal(r.humidity)));
    series.rows.push(r);
  });
  return series;
}

// Bất biến; giữ tối đa MAX_POINTS điểm cuối.
export function appendPoint(series, reading, now) {
  return {
    ...series,
    labels: [...series.labels, formatVnTime(now)].slice(-MAX_POINTS),
    temps: [...series.temps, reading.temperature].slice(-MAX_POINTS),
    hums: [...series.hums, reading.humidity].slice(-MAX_POINTS),
  };
}

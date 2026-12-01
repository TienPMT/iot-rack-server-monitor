import { formatOneDecimal, isFiniteNumber } from './format.js';

export const HISTORY_RANGES = ['realtime', '1h', '24h', '7d'];
export const RANGE_LABELS = { realtime: 'Realtime', '1h': '1 giờ', '24h': '24 giờ', '7d': '7 ngày' };
export const MAX_POINTS = 20;
export const HISTORY_EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
export const HISTORY_ERROR_MSG = 'Không tải được lịch sử';

export const EMPTY_SERIES = { labels: [], temps: [], hums: [], rows: [] };

// labels = thời điểm đo (ms). Trục x là trục linear theo thời gian (xem chartSetup.js):
// cửa sổ zoom lưu theo ms nên không trượt khi có điểm realtime mới, khoảng mất dữ liệu hiện đúng độ dài.
// Bỏ hàng thiếu nhiệt độ/độ ẩm/thời gian hợp lệ; số làm tròn 1 chữ số như bản cũ.
export function rowsToSeries(_range, rows) {
  const series = { labels: [], temps: [], hums: [], rows: [] };
  rows.forEach((r) => {
    if (!r || !isFiniteNumber(r.temperature) || !isFiniteNumber(r.humidity)) return;
    const at = new Date(r.timestamp).getTime();
    if (!isFiniteNumber(at)) return;
    series.labels.push(at);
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
    labels: [...series.labels, now.getTime()].slice(-MAX_POINTS),
    temps: [...series.temps, reading.temperature].slice(-MAX_POINTS),
    hums: [...series.hums, reading.humidity].slice(-MAX_POINTS),
  };
}

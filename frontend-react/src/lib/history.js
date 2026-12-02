import { formatOneDecimal, isFiniteNumber, formatVnClock, formatVnDate } from './format.js';

export const HISTORY_RANGES = ['realtime', '1h', '24h', '7d'];
export const RANGE_LABELS = { realtime: 'Realtime', '1h': '1 giờ', '24h': '24 giờ', '7d': '7 ngày' };
export const MAX_POINTS = 20;
export const HISTORY_EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
export const HISTORY_ERROR_MSG = 'Không tải được lịch sử';

export const EMPTY_SERIES = { labels: [], temps: [], hums: [], rows: [] };

// Khoảng ngắt đường trên biểu đồ. ESP32 gửi mỗi 5 giây (esp32/esp32.ino, interval = 5000).
// Backend gom bucket khi quá 500 dòng: bucket = ceil(rangeMs / 499) (Backend/utils/historyRange.js):
// 1h = 7 215 ms, 24h = 173 147 ms, 7d = 1 212 025 ms. Ngắt khi hai điểm cách nhau quá 3 bucket (hoặc 3 chu kỳ gửi).
export const SEND_INTERVAL_MS = 5000;
const RANGE_MS = { '1h': 3600000, '24h': 86400000, '7d': 604800000 };
const MAX_HISTORY_POINTS = 500;

export function gapThresholdMs(range) {
  const rangeMs = RANGE_MS[range];
  const bucket = rangeMs ? Math.ceil(rangeMs / (MAX_HISTORY_POINTS - 1)) : 0;
  return 3 * Math.max(SEND_INTERVAL_MS, bucket);
}

// labels = thời điểm đo (ms). Trục x là trục linear theo thời gian (xem chartSetup.js):
// cửa sổ zoom lưu theo ms nên không trượt khi có điểm realtime mới, khoảng mất dữ liệu hiện đúng độ dài.
// Hàng lỗi cảm biến (temp/hum null) giữ lại với giá trị null để biểu đồ ngắt đường; hàng thiếu thời gian hợp lệ thì bỏ.
// Số làm tròn 1 chữ số như bản cũ.
export function rowsToSeries(_range, rows) {
  const series = { labels: [], temps: [], hums: [], rows: [] };
  const num = (v) => (isFiniteNumber(v) ? Number(formatOneDecimal(v)) : null);
  rows.forEach((r) => {
    if (!r) return;
    const at = new Date(r.timestamp).getTime();
    if (!isFiniteNumber(at)) return;
    series.labels.push(at);
    series.temps.push(num(r.temperature));
    series.hums.push(num(r.humidity));
    series.rows.push(r);
  });
  return series;
}

// true khi không có điểm nào có số đo thật (rỗng hoặc toàn null).
export function seriesIsEmpty(series) {
  return series.labels.length === 0 || (series.temps.every((v) => v === null) && series.hums.every((v) => v === null));
}

// Bất biến; giữ tối đa MAX_POINTS điểm cuối. Gói lỗi cảm biến thêm điểm null (khoảng trống thật).
export function appendPoint(series, reading, now) {
  const bad = Boolean(reading.sensor_error);
  return {
    ...series,
    labels: [...series.labels, now.getTime()].slice(-MAX_POINTS),
    temps: [...series.temps, bad ? null : reading.temperature].slice(-MAX_POINTS),
    hums: [...series.hums, bad ? null : reading.humidity].slice(-MAX_POINTS),
  };
}

const DAY_MS = 24 * 3600 * 1000;

// Dòng tóm tắt trên biểu đồ: mốc đầu → mốc cuối · số điểm có số đo thật (không đếm hàng trống của khoảng mất dữ liệu).
// Khoảng từ một ngày trở lên thì kèm ngày, nếu không 24 giờ sẽ đọc thành "11:06 → 11:06".
export function chartSpanText(series) {
  const labels = (series && series.labels) || [];
  const n = labels.length;
  if (!n) return 'Chưa có điểm nào';
  const temps = series.temps || [];
  const hums = series.hums || [];
  let count = 0;
  for (let i = 0; i < n; i++) if (isFiniteNumber(temps[i]) || isFiniteNumber(hums[i])) count++;
  const first = labels[0];
  const last = labels[n - 1];
  const withDate = last - first >= DAY_MS;
  const fmt = (t) => (withDate ? formatVnClock(t) + ' ' + formatVnDate(t) : formatVnClock(t));
  return `${fmt(first)} → ${fmt(last)} · ${count} điểm`;
}

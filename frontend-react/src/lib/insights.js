// Tính toán phụ cho giao diện: cảnh báo, thống kê, thời gian tương đối.
// Chỉ dùng dữ liệu thật (gói MQTT, /api/history, /api/rules, /api/device/status), không sinh số liệu.
import { formatOneDecimal, formatVnDateTime, isFiniteNumber } from './format.js';
import { tempLevel, humidityLevel } from './telemetry.js';

const LEAK_TEXT = 'Phát hiện rò nước trong tủ rack';
const SENSOR_TEXT = 'Lỗi cảm biến nhiệt độ/độ ẩm';
const OFFLINE_TEXT = 'Thiết bị mất kết nối (offline)';
const STALE_TEXT = 'Mất dữ liệu từ thiết bị';

// Danh sách cảnh báo hiện tại, nặng trước. Ngưỡng chỉ xét khi đã tải được rules (giống tô màu card).
// device: { offline, stale, lastTelemetryAt } từ deviceAlertState(); mất kết nối/mất dữ liệu/lỗi cảm biến là critical.
export function alertsFor(reading, rules, device) {
  const list = [];
  if (device && device.offline) list.push({ level: 'critical', key: 'offline', text: OFFLINE_TEXT });
  if (device && device.stale) {
    const when = device.lastTelemetryAt ? formatVnDateTime(device.lastTelemetryAt) : '';
    list.push({ level: 'critical', key: 'stale', text: when ? `${STALE_TEXT} (lần cuối ${when})` : STALE_TEXT });
  }
  if (!reading) return sortBySeverity(list);
  if (reading.water_leak === true) list.push({ level: 'critical', key: 'leak', text: LEAK_TEXT });
  if (reading.sensor_error) {
    list.push({ level: 'critical', key: 'sensor', text: SENSOR_TEXT });
  } else if (rules) {
    const t = reading.temperature;
    const h = reading.humidity;
    const tl = tempLevel(t, rules);
    if (tl === 'critical') {
      list.push({
        level: 'critical',
        key: 'temp',
        text: `Nhiệt độ ${formatOneDecimal(t)} °C vượt ngưỡng nguy hiểm ${rules.critical_temp_threshold} °C`,
      });
    } else if (tl === 'warn') {
      list.push({
        level: 'warn',
        key: 'temp',
        text: `Nhiệt độ ${formatOneDecimal(t)} °C vượt ngưỡng bật quạt ${rules.fan_temp_threshold} °C`,
      });
    }
    if (humidityLevel(h, rules) === 'critical') {
      list.push({
        level: 'warn',
        key: 'hum',
        text: `Độ ẩm ${formatOneDecimal(h)} % vượt ngưỡng cảnh báo ${rules.humidity_alert_threshold} %`,
      });
    }
  }
  return sortBySeverity(list);
}

function sortBySeverity(list) {
  const rank = { critical: 0, warn: 1 };
  return list.sort((a, b) => rank[a.level] - rank[b.level]);
}

export function seriesStats(values) {
  const nums = (values || []).filter(isFiniteNumber);
  if (!nums.length) return null;
  const sum = nums.reduce((s, v) => s + v, 0);
  return { min: Math.min(...nums), max: Math.max(...nums), avg: sum / nums.length, count: nums.length };
}

// at: Date | ISO string | ms. Trả '' nếu không hợp lệ.
export function relativeTime(at, now = Date.now()) {
  if (at === null || at === undefined) return '';
  const t = at instanceof Date ? at.getTime() : typeof at === 'number' ? at : new Date(at).getTime();
  if (!isFiniteNumber(t)) return '';
  const s = Math.floor(Math.max(0, now - t) / 1000);
  if (s < 5) return 'vừa xong';
  if (s < 60) return `${s} giây trước`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.floor(h / 24)} ngày trước`;
}

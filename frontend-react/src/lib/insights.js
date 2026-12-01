// Tính toán phụ cho giao diện IoT: cảnh báo, thống kê, thời gian tương đối, gauge, sparkline.
// Chỉ dùng dữ liệu thật (gói MQTT, /api/history, /api/rules, /api/device/status), không sinh số liệu.
import { formatOneDecimal, isFiniteNumber } from './format.js';
import { tempLevel, humidityLevel } from './telemetry.js';

export const RECENT_MAX = 30;

const LEAK_TEXT = 'Phát hiện rò nước trong tủ rack';
const SENSOR_TEXT = 'Lỗi cảm biến nhiệt độ/độ ẩm';

// Danh sách cảnh báo hiện tại, nặng trước. Ngưỡng chỉ xét khi đã tải được rules (giống tô màu card).
export function alertsFor(reading, rules) {
  if (!reading) return [];
  const list = [];
  if (reading.water_leak === true) list.push({ level: 'critical', key: 'leak', text: LEAK_TEXT });
  if (reading.sensor_error) {
    list.push({ level: 'warn', key: 'sensor', text: SENSOR_TEXT });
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

export function gaugePercent(value, min, max) {
  if (!isFiniteNumber(value) || max <= min) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

// Đường SVG cho sparkline trong khung w x h (chừa 1px trên/dưới cho nét vẽ).
export function sparkPath(values, w, h) {
  const nums = (values || []).filter(isFiniteNumber);
  if (nums.length < 2) return '';
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const pad = 1;
  const span = max - min;
  return nums
    .map((v, i) => {
      const x = (i / (nums.length - 1)) * w;
      const y = span === 0 ? h / 2 : pad + (1 - (v - min) / span) * (h - 2 * pad);
      return (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    })
    .join(' ');
}

// Bộ đệm điểm realtime cho sparkline; bỏ gói lỗi cảm biến.
export function pushRecent(list, reading, at) {
  if (!reading || !isFiniteNumber(reading.temperature) || !isFiniteNumber(reading.humidity)) return list;
  return [...list, { at, temperature: reading.temperature, humidity: reading.humidity }].slice(-RECENT_MAX);
}

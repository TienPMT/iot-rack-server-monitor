// Chuỗi/class giữ nguyên từ Frontend/app.js.
import { isFiniteNumber } from './format.js';

export const MODE_BADGES = {
  auto: { text: 'Chế độ: Tự động', cls: 'bg-info' },
  manual: { text: 'Chế độ: Thủ công', cls: 'bg-warning' },
};
export const MODE_BADGE_UNKNOWN = { text: 'Chế độ: chưa rõ', cls: 'bg-secondary' };

export function modeBadgeFor(rules) {
  const mode = rules && rules.mode;
  return Object.prototype.hasOwnProperty.call(MODE_BADGES, mode) ? MODE_BADGES[mode] : MODE_BADGE_UNKNOWN;
}

export const THRESHOLD_FIELDS = [
  { id: 'fan_temp_threshold', label: 'Ngưỡng bật quạt' },
  { id: 'critical_temp_threshold', label: 'Ngưỡng nguy hiểm' },
  { id: 'humidity_alert_threshold', label: 'Ngưỡng cảnh báo độ ẩm' },
];
export const SWITCH_FIELDS = [
  'fan_rule_enabled',
  'leak_alarm_enabled',
  'humidity_alarm_enabled',
  'critical_power_enabled',
];

export const RULES_LOAD_FAIL_MSG = 'Không tải được cấu hình, tải lại trang để thử lại';
export const RULES_SAVE_FAIL_MSG = 'Không lưu được cấu hình, thử lại sau';

// Giá trị cho form điều khiển: ngưỡng là chuỗi, công tắc là boolean (chỉ true khi đúng true), mode auto/manual.
export function rulesToForm(rules) {
  const r = rules || {};
  const thresholds = {};
  THRESHOLD_FIELDS.forEach((f) => {
    thresholds[f.id] = r[f.id] !== undefined && r[f.id] !== null ? String(r[f.id]) : '';
  });
  const switches = {};
  SWITCH_FIELDS.forEach((id) => {
    switches[id] = r[id] === true;
  });
  const mode = r.mode === 'auto' || r.mode === 'manual' ? r.mode : 'auto';
  return { thresholds, switches, mode };
}

// Ô trống thành NaN (để validateRuleForm báo lỗi), còn lại ép sang number.
export function formToPayload(form) {
  const v = {};
  THRESHOLD_FIELDS.forEach((f) => {
    const raw = form.thresholds[f.id];
    v[f.id] = String(raw).trim() === '' ? NaN : Number(raw);
  });
  SWITCH_FIELDS.forEach((id) => {
    v[id] = form.switches[id] === true;
  });
  v.mode = form.mode;
  return v;
}

export function validateRuleForm(v) {
  const errors = [];
  THRESHOLD_FIELDS.forEach((f) => {
    const n = v[f.id];
    if (!isFiniteNumber(n) || n < 0 || n > 100) {
      errors.push(f.label + ' phải từ 0 đến 100');
    }
  });
  if (
    isFiniteNumber(v.fan_temp_threshold) &&
    isFiniteNumber(v.critical_temp_threshold) &&
    v.fan_temp_threshold >= v.critical_temp_threshold
  ) {
    errors.push('Ngưỡng bật quạt phải nhỏ hơn ngưỡng nguy hiểm');
  }
  return errors;
}

// errors[] (chỉ chuỗi) -> message -> fallback.
export function serverErrorList(data, fallback) {
  let list =
    data && Array.isArray(data.errors) ? data.errors.filter((e) => typeof e === 'string') : [];
  if (!list.length && data && typeof data.message === 'string') list = [data.message];
  if (!list.length) list = [fallback];
  return list;
}

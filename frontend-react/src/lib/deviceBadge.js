import { formatVnDateTime } from './format.js';

export const DEVICE_BADGES = {
  online: { text: 'Thiết bị trực tuyến', cls: 'bg-success' },
  offline: { text: 'Thiết bị mất kết nối', cls: 'bg-danger' },
};
export const DEVICE_BADGE_UNKNOWN = { text: 'Chưa rõ trạng thái', cls: 'bg-secondary' };
export const SENSOR_ERROR_TEXT = 'Lỗi cảm biến';
export const DEVICE_BADGE_SENSOR_ERROR = { text: SENSOR_ERROR_TEXT, cls: 'bg-warning' };
export const TELEMETRY_STALE_TEXT = 'Mất dữ liệu';

function staleBadge(lastTelemetryAt) {
  const when = lastTelemetryAt ? formatVnDateTime(lastTelemetryAt) : '';
  const text = when ? TELEMETRY_STALE_TEXT + ' (lần cuối ' + when + ')' : TELEMETRY_STALE_TEXT;
  return { text, cls: 'bg-warning' };
}

// Ưu tiên: mất kết nối (LWT offline) > mất dữ liệu > lỗi cảm biến > trạng thái online.
export function pickDeviceBadge(data) {
  if (!data) return DEVICE_BADGE_UNKNOWN;
  if (data.status === 'offline') return DEVICE_BADGES.offline;
  if (data.telemetry_stale === true) return staleBadge(data.last_telemetry_at);
  if (data.sensor_error) return DEVICE_BADGE_SENSOR_ERROR;
  if (Object.prototype.hasOwnProperty.call(DEVICE_BADGES, data.status)) return DEVICE_BADGES[data.status];
  return DEVICE_BADGE_UNKNOWN;
}

// Used for the stale note: old code showed it when the badge is the offline badge.
export function isOfflineBadge(b) {
  return b === DEVICE_BADGES.offline;
}

// Cờ cảnh báo từ /api/device/status cho alertsFor. Ưu tiên giống huy hiệu: mất kết nối thì không báo thêm mất dữ liệu.
export function deviceAlertState(data) {
  const offline = !!data && data.status === 'offline';
  const stale = !!data && !offline && data.telemetry_stale === true;
  const state = { offline, stale };
  if (stale && data.last_telemetry_at) state.lastTelemetryAt = data.last_telemetry_at;
  return state;
}

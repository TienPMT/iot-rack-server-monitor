import { formatVnTime } from './format.js';
import { formatMs } from './latency.js';

export const LAST_COMMAND_PATH = '/api/control/last';
export const LAST_COMMAND_POLL_MS = 5000;
export const LAST_COMMAND_EMPTY_TEXT = 'Chưa có lệnh nào được gửi';
export const LAST_COMMAND_ERROR_TEXT = 'Không tải được lệnh gần nhất';
export const ACKED_TEXT = 'đã xác nhận';
export const NOT_ACKED_TEXT = 'chưa xác nhận';

export const SOURCE_LABELS = { auto: 'tự động', manual: 'thủ công' };
const STATUS_SEPARATOR = ' · ';

// Body của GET /api/control/last -> "Lệnh gần nhất (tự động): quạt ON, còi ON, nguồn OFF, lúc 15:53:50".
// Dạng rỗng (commands null, chưa gửi lệnh nào) -> null.
export function lastCommandText(data) {
  const cmds = data && data.commands;
  if (!cmds || typeof cmds !== 'object') return null;
  const label = SOURCE_LABELS[data.source];
  const head = label ? `Lệnh gần nhất (${label})` : 'Lệnh gần nhất';
  const time = formatVnTime(data.sent_at);
  const tail = time ? `, lúc ${time}` : '';
  return `${head}: quạt ${cmds.fan}, còi ${cmds.alarm}, nguồn ${cmds.power}${tail}`;
}

// Độ trễ gửi -> xác nhận (ms): ưu tiên latency_ms của backend, không có thì tính acked_at - sent_at.
// Chưa xác nhận hoặc thời gian không hợp lệ -> null.
export function ackLatencyMs(data) {
  if (!data || !data.acked_at) return null;
  if (typeof data.latency_ms === 'number' && isFinite(data.latency_ms)) return data.latency_ms;
  const ms = new Date(data.acked_at).getTime() - new Date(data.sent_at).getTime();
  return isFinite(ms) && ms >= 0 ? ms : null;
}

// "đã xác nhận, 120 ms" | "đã xác nhận" (không tính được độ trễ) | "chưa xác nhận".
export function ackText(data) {
  if (!data || !data.acked_at) return NOT_ACKED_TEXT;
  const ms = ackLatencyMs(data);
  return ms === null ? ACKED_TEXT : `${ACKED_TEXT}, ${formatMs(ms)}`;
}

// Dòng trạng thái dưới lệnh gần nhất: "đã xác nhận, 120 ms · bởi admin". Dạng rỗng -> null.
// Chỉ lệnh thủ công mới ghi người gửi (lệnh tự động do rule engine gửi).
export function lastCommandStatusText(data) {
  if (!data || !data.commands || typeof data.commands !== 'object') return null;
  const parts = [ackText(data)];
  if (data.source === 'manual' && data.actor) parts.push(`bởi ${data.actor}`);
  return parts.join(STATUS_SEPARATOR);
}

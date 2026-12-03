import { formatVnDate, formatVnTime } from './format.js';
import { formatMs } from './latency.js';
import { ackLatencyMs, SOURCE_LABELS } from './lastCommand.js';

export const COMMAND_HISTORY_PAGE_SIZE = 10;
export const COMMAND_HISTORY_ERROR_TEXT = 'Không tải được lịch sử lệnh';
export const COMMAND_HISTORY_EMPTY_TEXT = 'Chưa có lệnh nào được gửi';
export const NOT_ACKED_CELL = 'chưa';
const EMPTY_CELL = '--';

export function commandHistoryPath(page) {
  return `/api/control/history?page=${page}&limit=${COMMAND_HISTORY_PAGE_SIZE}`;
}

// "03/12 15:53:50" theo giờ Việt Nam; thời gian không hợp lệ -> "--".
export function formatCommandTime(at) {
  const date = formatVnDate(at);
  const time = formatVnTime(at);
  return date && time ? `${date} ${time}` : EMPTY_CELL;
}

export function sourceLabel(source) {
  return SOURCE_LABELS[source] || EMPTY_CELL;
}

// Cột Xác nhận: "120 ms" khi thiết bị đã xác nhận, "chưa" khi chưa.
export function ackCell(item) {
  if (!item || !item.acked_at) return NOT_ACKED_CELL;
  const ms = ackLatencyMs(item);
  return ms === null ? EMPTY_CELL : formatMs(ms);
}

export function commandCell(commands, key) {
  return (commands && commands[key]) || EMPTY_CELL;
}

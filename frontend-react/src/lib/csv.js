export const CSV_HEADER = 'timestamp,thoi_gian_vn,temperature,humidity,water_leak';

export function formatVnFull(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
}

function cell(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// BOM để Excel đọc đúng UTF-8; ngắt dòng CRLF.
export function historyToCsv(rows) {
  const lines = [CSV_HEADER];
  rows.forEach((r) => {
    lines.push(
      [r.timestamp, formatVnFull(r.timestamp), r.temperature, r.humidity, r.water_leak].map(cell).join(',')
    );
  });
  return '﻿' + lines.join('\r\n');
}

// Giờ Việt Nam (UTC+7): rack01-history-1h-YYYYMMDD-HHMM.csv
export function csvFileName(range, now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString();
  const date = vn.slice(0, 10).replace(/-/g, '');
  const time = vn.slice(11, 16).replace(':', '');
  return `rack01-history-${range}-${date}-${time}.csv`;
}

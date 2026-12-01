// Bảng sự kiện kiểu bảng giờ tàu: gộp sự kiện thiết bị do máy chủ ghi với sự kiện quan sát được trong phiên này
// (cảnh báo vừa bắt đầu, lệnh tay đã được máy chủ xác nhận). Không suy đoán trạng thái relay.
import { formatDuration } from './format.js';

export const BOARD_MAX = 12;

const ONOFF = { ON: 'BẬT', OFF: 'TẮT' };

function toMs(at) {
  if (typeof at === 'number') return at;
  const t = new Date(at).getTime();
  return Number.isFinite(t) ? t : 0;
}

function deviceRow(ev) {
  const at = toMs(ev.at);
  if (ev.status === 'online') {
    const d = formatDuration(ev.offline_duration_ms);
    return { at, source: 'server', text: 'Thiết bị trực tuyến lại', status: d ? 'Sau ' + d : 'Trực tuyến', tone: 'ok' };
  }
  if (ev.status === 'offline') {
    return { at, source: 'server', text: 'Mất kết nối thiết bị', status: 'Mất kết nối', tone: 'crit' };
  }
  return { at, source: 'server', text: 'Chưa rõ trạng thái thiết bị', status: 'Chưa rõ', tone: 'idle' };
}

function sessionRow(ev) {
  if (ev.kind === 'command') {
    const fan = ONOFF[ev.fan] || ev.fan;
    const alarm = ONOFF[ev.alarm] || ev.alarm;
    return {
      at: ev.at,
      source: 'session',
      text: `Lệnh tay: quạt ${fan}, còi ${alarm} · cmd_id ${ev.cmdId}`,
      status: 'Đã xác nhận',
      tone: 'ok',
    };
  }
  const crit = ev.level === 'critical';
  return { at: ev.at, source: 'session', text: ev.text, status: crit ? 'Nguy hiểm' : 'Cảnh báo', tone: crit ? 'crit' : 'warn' };
}

// Hàng của bảng, mới nhất trước, tối đa BOARD_MAX.
export function boardRows({ deviceEvents, sessionEvents } = {}) {
  const rows = [];
  if (Array.isArray(deviceEvents)) rows.push(...deviceEvents.map(deviceRow));
  if (Array.isArray(sessionEvents)) rows.push(...sessionEvents.map(sessionRow));
  return rows.sort((a, b) => b.at - a.at).slice(0, BOARD_MAX);
}

// Cảnh báo vừa xuất hiện so với lần đo trước (prevKeys: key của các cảnh báo đang có).
export function alertOnsets(prevKeys, alerts, at) {
  const prev = new Set(prevKeys || []);
  return (alerts || [])
    .filter((a) => !prev.has(a.key))
    .map((a) => ({ kind: 'alert', at, key: a.key, level: a.level, text: a.text }));
}

// Sự kiện lệnh tay, chỉ khi máy chủ trả về lệnh kèm cmd_id.
export function commandEvent(res, at) {
  const d = res && res.data;
  const cmds = d && d.commands;
  if (!res || !res.ok || res.status !== 200 || !cmds || typeof cmds !== 'object') return null;
  if (d.cmd_id === undefined || d.cmd_id === null) return null;
  return { kind: 'command', at, fan: cmds.fan, alarm: cmds.alarm, cmdId: d.cmd_id };
}

import { serverErrorList } from './rules.js';

// Chuỗi giữ nguyên từ Frontend/app.js.
export const CONTROL_MSGS = {
  conflict: 'Đang ở chế độ Tự động: hãy chuyển sang Thủ công trong Cấu hình quy tắc trước khi điều khiển tay.',
  mqtt: 'Mất kết nối MQTT, chưa gửi được lệnh.',
  forbidden: 'Cần quyền Admin',
  generic: 'Không gửi được lệnh, thử lại sau',
};
export const LAST_CMD_IDLE_TEXT = 'Chưa gửi lệnh nào trong phiên này';

export function controlErrorText(res) {
  if (res.status === 409) return CONTROL_MSGS.conflict;
  if (res.status === 503) return CONTROL_MSGS.mqtt;
  if (res.status === 403) return CONTROL_MSGS.forbidden;
  if (res.status === 400) {
    const list = serverErrorList(res.data, '');
    const real = list.filter((m) => m !== '');
    if (real.length) return real.join('; ');
  }
  return CONTROL_MSGS.generic;
}

// Trả về text "Lệnh gần nhất" nếu response hợp lệ, ngược lại null.
export function lastCmdText(res) {
  const cmds = res.data && res.data.commands;
  if (
    res.status === 200 &&
    res.ok &&
    cmds &&
    typeof cmds === 'object' &&
    res.data.cmd_id !== undefined &&
    res.data.cmd_id !== null
  ) {
    return 'Lệnh gần nhất: quạt ' + cmds.fan + ', còi ' + cmds.alarm + ' (cmd_id ' + res.data.cmd_id + ')';
  }
  return null;
}

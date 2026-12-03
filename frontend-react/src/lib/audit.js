import { ROLE_LABELS, STATUS_LABELS } from './users.js';

export const AUDIT_PAGE_SIZE = 10;
export const AUDIT_ERROR_TEXT = 'Không tải được nhật ký thao tác';
export const AUDIT_EMPTY_TEXT = 'Chưa có thao tác nào được ghi';

export const ACTION_LABELS = {
  'rules.update': 'Đổi cấu hình quy tắc',
  'control.manual': 'Điều khiển thủ công',
  'user.register': 'Tự đăng ký tài khoản',
  'user.create': 'Tạo tài khoản',
  'user.update': 'Cập nhật tài khoản',
};

const COMMAND_NAMES = [
  ['fan', 'quạt'],
  ['alarm', 'còi'],
  ['power', 'nguồn'],
];
// Trường của tài khoản hiện bằng tiếng Việt, giá trị đổi sang nhãn (Chờ duyệt, Quản trị viên...).
const USER_FIELDS = {
  role: { name: 'quyền', labels: ROLE_LABELS },
  status: { name: 'trạng thái', labels: STATUS_LABELS },
};
const EMPTY_CELL = '--';
const ARROW = ' -> ';
const PART_SEPARATOR = ', ';

export function auditPath(page) {
  return `/api/audit?page=${page}&limit=${AUDIT_PAGE_SIZE}`;
}

export function actionLabel(action) {
  return ACTION_LABELS[action] || action || EMPTY_CELL;
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isChange = (v) => isPlainObject(v) && 'from' in v && 'to' in v;
const show = (v) => (v === null || v === undefined || v === '' ? EMPTY_CELL : String(v));

function userValue(field, value) {
  const spec = USER_FIELDS[field];
  return (spec && spec.labels[value]) || show(value);
}

function userFieldName(field) {
  return (USER_FIELDS[field] && USER_FIELDS[field].name) || field;
}

function commandsText(detail) {
  return COMMAND_NAMES.filter(([key]) => key in detail)
    .map(([key, name]) => `${name} ${show(detail[key])}`)
    .join(PART_SEPARATOR);
}

// { field: {from, to} } hoặc { field: value } -> "field: 45 -> 28, mode: auto -> manual".
function fieldsText(detail, isUserAction) {
  return Object.entries(detail)
    .map(([field, value]) => {
      const name = isUserAction ? userFieldName(field) : field;
      const fmt = (v) => (isUserAction ? userValue(field, v) : show(v));
      return isChange(value) ? `${name}: ${fmt(value.from)}${ARROW}${fmt(value.to)}` : `${name}: ${fmt(value)}`;
    })
    .join(PART_SEPARATOR);
}

// Cột Chi tiết dễ đọc: lệnh tay -> "quạt ON, còi OFF, nguồn ON"; cập nhật -> "fan_temp_threshold: 45 -> 28".
export function auditDetailText(entry) {
  const detail = entry && entry.detail;
  if (!isPlainObject(detail) || Object.keys(detail).length === 0) return EMPTY_CELL;
  if (entry.action === 'control.manual') return commandsText(detail) || EMPTY_CELL;
  return fieldsText(detail, String(entry.action).startsWith('user.'));
}

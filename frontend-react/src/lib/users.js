import { USERNAME_MAX, USERNAME_MIN, PASSWORD_MIN } from './credentials.js';

export const USERS_PATH = '/api/users';
export const USERS_PAGE_SIZE = 10;

export const ROLE_ADMIN = 'admin';
export const ROLE_USER = 'user';
export const STATUS_ACTIVE = 'active';
export const STATUS_PENDING = 'pending';
export const STATUS_DISABLED = 'disabled';

export const ROLE_LABELS = { [ROLE_ADMIN]: 'Quản trị viên', [ROLE_USER]: 'Người dùng' };
export const STATUS_LABELS = {
  [STATUS_ACTIVE]: 'Hoạt động',
  [STATUS_PENDING]: 'Chờ duyệt',
  [STATUS_DISABLED]: 'Đã khóa',
};
const STATUS_BADGE_CLASSES = {
  [STATUS_ACTIVE]: 'text-bg-success',
  [STATUS_PENDING]: 'text-bg-warning',
  [STATUS_DISABLED]: 'text-bg-secondary',
};

export const ACTION_APPROVE = 'Duyệt';
export const ACTION_DISABLE = 'Khóa';
export const ACTION_ENABLE = 'Mở khóa';
export const ACTION_CHANGE_ROLE = 'Đổi quyền';

export const USERS_ERROR_TEXT = 'Không tải được danh sách người dùng';
export const USERS_EMPTY_TEXT = 'Chưa có tài khoản nào';
export const USER_CREATED_TEXT = 'Đã tạo tài khoản';
export const DUPLICATE_USER_TEXT = 'Tên đăng nhập đã tồn tại';
export const SELF_CHANGE_TEXT = 'Không thể đổi quyền hoặc khóa chính mình';
export const LAST_ADMIN_TEXT = 'Phải còn ít nhất một quản trị viên đang hoạt động';
export const CONFLICT_TEXT = `${SELF_CHANGE_TEXT}. ${LAST_ADMIN_TEXT}`;
export const INVALID_DATA_TEXT = 'Dữ liệu không hợp lệ';
export const USER_NOT_FOUND_TEXT = 'Không tìm thấy tài khoản, danh sách đã được tải lại';
export const ACTION_FAILED_TEXT = 'Không thực hiện được, thử lại sau';

const MSG_USERNAME = `Tên đăng nhập phải từ ${USERNAME_MIN} đến ${USERNAME_MAX} ký tự`;
const MSG_PASSWORD = `Mật khẩu phải có ít nhất ${PASSWORD_MIN} ký tự`;
const MSG_ROLE = 'Quyền không hợp lệ';
const EMPTY_CELL = '--';
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

export function usersPath(page) {
  return `${USERS_PATH}?page=${page}&limit=${USERS_PAGE_SIZE}`;
}

export function userPath(id) {
  return `${USERS_PATH}/${encodeURIComponent(id)}`;
}

export function statusBadgeClass(status) {
  return 'badge ' + (STATUS_BADGE_CLASSES[status] || 'text-bg-light');
}

const CREATED_AT_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

// "03/12/2026" theo giờ Việt Nam; thời gian không hợp lệ -> "--".
export function formatCreatedAt(at) {
  const d = new Date(at);
  return at && !isNaN(d.getTime()) ? CREATED_AT_FORMAT.format(d) : EMPTY_CELL;
}

// Các thao tác cho một dòng: [{ label, patch }]. Dòng của chính mình không có thao tác (backend cũng chặn, 409).
export function userActions(user, selfId) {
  if (!user || (selfId && user.id === selfId)) return [];
  const actions = [];
  if (user.status === STATUS_PENDING) actions.push({ label: ACTION_APPROVE, patch: { status: STATUS_ACTIVE } });
  if (user.status === STATUS_ACTIVE) actions.push({ label: ACTION_DISABLE, patch: { status: STATUS_DISABLED } });
  if (user.status === STATUS_DISABLED) actions.push({ label: ACTION_ENABLE, patch: { status: STATUS_ACTIVE } });
  const nextRole = user.role === ROLE_ADMIN ? ROLE_USER : ROLE_ADMIN;
  actions.push({ label: ACTION_CHANGE_ROLE, patch: { role: nextRole } });
  return actions;
}

// Khớp Backend/utils/userValidator.js validateUserCreate (không trim, vì backend không trim).
export function validateUserForm({ username, password, role } = {}) {
  const errors = {};
  if (typeof username !== 'string' || username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    errors.username = MSG_USERNAME;
  }
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) errors.password = MSG_PASSWORD;
  if (!(role in ROLE_LABELS)) errors.role = MSG_ROLE;
  return errors;
}

// Lỗi POST /api/users -> câu cố định, không bao giờ hiện chữ của server.
export function createErrorText(status) {
  if (status === HTTP_CONFLICT) return DUPLICATE_USER_TEXT;
  if (status === HTTP_BAD_REQUEST) return INVALID_DATA_TEXT;
  return ACTION_FAILED_TEXT;
}

// Lỗi PATCH /api/users/:id -> câu cố định. Backend trả 409 khi tự đổi mình hoặc khi bỏ admin cuối cùng.
// Biết phiên hiện tại thì dòng của mình không có nút, nên 409 chỉ có thể là admin cuối cùng.
export function updateErrorText(status, selfKnown) {
  if (status === HTTP_CONFLICT) return selfKnown ? LAST_ADMIN_TEXT : CONFLICT_TEXT;
  if (status === HTTP_NOT_FOUND) return USER_NOT_FOUND_TEXT;
  if (status === HTTP_BAD_REQUEST) return INVALID_DATA_TEXT;
  return ACTION_FAILED_TEXT;
}

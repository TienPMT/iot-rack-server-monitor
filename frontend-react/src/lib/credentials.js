// Khớp Backend/utils/credentialValidator.js
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const PASSWORD_MIN = 8;

const MSG_USERNAME = `Tên đăng nhập phải từ ${USERNAME_MIN} đến ${USERNAME_MAX} ký tự`;
const MSG_PASSWORD = `Mật khẩu phải có ít nhất ${PASSWORD_MIN} ký tự`;
const MSG_CONFIRM = 'Mật khẩu nhập lại không khớp';
const MSG_LOGIN_USERNAME = 'Vui lòng nhập tài khoản';
const MSG_LOGIN_PASSWORD = 'Vui lòng nhập mật khẩu';

// Không trim, vì backend không trim.
export function validateLoginForm({ username, password } = {}) {
  const errors = {};
  if (!username) errors.username = MSG_LOGIN_USERNAME;
  if (!password) errors.password = MSG_LOGIN_PASSWORD;
  return errors;
}

export function validateRegisterForm({ username, password, confirm } = {}) {
  const errors = {};
  if (typeof username !== 'string' || username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    errors.username = MSG_USERNAME;
  }
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    errors.password = MSG_PASSWORD;
  }
  if (password !== confirm) errors.confirm = MSG_CONFIRM;
  return errors;
}

export function retryAfterMinutes(header) {
  const sec = Number(header);
  if (header == null || !Number.isFinite(sec) || sec <= 0) return null;
  return Math.ceil(sec / 60);
}

export function rateLimitMessage(min) {
  return min
    ? `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${min} phút.`
    : 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.';
}

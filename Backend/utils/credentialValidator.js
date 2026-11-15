const USERNAME_MIN = 3;
const USERNAME_MAX = 32;
const PASSWORD_MIN = 8;

// Trả về chuỗi lỗi (tiếng Việt) hoặc null nếu hợp lệ
const validateRegistration = ({ username, password } = {}) => {
    if (typeof username !== 'string' || username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
        return `Tên đăng nhập phải từ ${USERNAME_MIN} đến ${USERNAME_MAX} ký tự`;
    }
    if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
        return `Mật khẩu phải có ít nhất ${PASSWORD_MIN} ký tự`;
    }
    return null;
};

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0;

module.exports = { validateRegistration, isNonEmptyString, USERNAME_MIN, USERNAME_MAX, PASSWORD_MIN };

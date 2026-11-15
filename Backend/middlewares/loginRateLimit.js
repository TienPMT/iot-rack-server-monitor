const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
// Mã trạng thái của lần đăng nhập thất bại (sai tài khoản/mật khẩu hoặc thiếu trường)
const FAILED_STATUSES = new Set([400, 401]);
const SUCCESS_STATUS = 200;
// Giới hạn bộ nhớ: username dài do client gửi bị cắt, số key theo dõi có trần
const MAX_USERNAME_KEY_LENGTH = 64;
const MAX_TRACKED_KEYS = 10000;

// Giới hạn đăng nhập sai theo IP + username, lưu trong bộ nhớ (mất khi restart server).
// Lần thử được tính ngay khi bắt đầu (kể cả đang chờ bcrypt) để loạt request song song không vượt được giới hạn;
// thành công thì xoá bộ đếm, lỗi server (không phải 400/401) thì trả lại lượt đó.
const createLoginRateLimiter = ({
    maxAttempts = MAX_FAILED_ATTEMPTS,
    windowMs = WINDOW_MS,
    now = Date.now,
    maxTrackedKeys = MAX_TRACKED_KEYS
} = {}) => {
    const attempts = new Map(); // key -> mảng thời điểm thử (theo thứ tự tăng)

    const recentAttempts = (key) => {
        const cutoff = now() - windowMs;
        const recent = (attempts.get(key) || []).filter((time) => time > cutoff);
        if (recent.length === 0) {
            attempts.delete(key);
        } else {
            attempts.set(key, recent);
        }
        return recent;
    };

    const evictOverflow = () => {
        if (attempts.size <= maxTrackedKeys) return;
        for (const key of [...attempts.keys()]) recentAttempts(key);
        // Còn vượt trần thì bỏ key cũ nhất (Map giữ thứ tự thêm vào)
        for (const key of attempts.keys()) {
            if (attempts.size <= maxTrackedKeys) break;
            attempts.delete(key);
        }
    };

    const releaseAttempt = (key, startedAt) => {
        const times = attempts.get(key);
        if (!times) return;
        const index = times.indexOf(startedAt);
        if (index !== -1) times.splice(index, 1);
        if (times.length === 0) attempts.delete(key);
    };

    const keyOf = (req) => {
        const username = String(req.body && req.body.username).slice(0, MAX_USERNAME_KEY_LENGTH);
        return `${req.ip}|${username}`;
    };

    const middleware = (req, res, next) => {
        const key = keyOf(req);
        const recent = recentAttempts(key);
        if (recent.length >= maxAttempts) {
            const retryAfterSec = Math.ceil((recent[0] + windowMs - now()) / 1000);
            res.set('Retry-After', String(retryAfterSec));
            return res.status(429).json({ message: 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.' });
        }

        const startedAt = now();
        attempts.set(key, [...recent, startedAt]);
        evictOverflow();

        res.on('finish', () => {
            if (res.statusCode === SUCCESS_STATUS) {
                attempts.delete(key);
            } else if (!FAILED_STATUSES.has(res.statusCode)) {
                releaseAttempt(key, startedAt);
            }
        });
        next();
    };

    return middleware;
};

module.exports = createLoginRateLimiter();
module.exports.createLoginRateLimiter = createLoginRateLimiter;

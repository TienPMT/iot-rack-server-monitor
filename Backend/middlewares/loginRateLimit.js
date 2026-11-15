const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
// Mã trạng thái của lần đăng nhập thất bại (sai tài khoản/mật khẩu hoặc thiếu trường)
const FAILED_STATUSES = new Set([400, 401]);

// Giới hạn đăng nhập sai theo IP + username, lưu trong bộ nhớ (mất khi restart server)
const createLoginRateLimiter = ({ maxAttempts = MAX_FAILED_ATTEMPTS, windowMs = WINDOW_MS, now = Date.now } = {}) => {
    const failures = new Map(); // key -> mảng thời điểm thất bại

    const recentFailures = (key) => {
        const cutoff = now() - windowMs;
        const recent = (failures.get(key) || []).filter((time) => time > cutoff);
        if (recent.length === 0) {
            failures.delete(key);
        } else {
            failures.set(key, recent);
        }
        return recent;
    };

    const keyOf = (req) => `${req.ip}|${String(req.body && req.body.username)}`;

    const middleware = (req, res, next) => {
        const key = keyOf(req);
        const recent = recentFailures(key);
        if (recent.length >= maxAttempts) {
            const retryAfterSec = Math.ceil((recent[0] + windowMs - now()) / 1000);
            res.set('Retry-After', String(retryAfterSec));
            return res.status(429).json({ message: 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.' });
        }

        res.on('finish', () => {
            if (FAILED_STATUSES.has(res.statusCode)) {
                failures.set(key, [...recentFailures(key), now()]);
            } else if (res.statusCode === 200) {
                failures.delete(key);
            }
        });
        next();
    };

    return middleware;
};

module.exports = createLoginRateLimiter();
module.exports.createLoginRateLimiter = createLoginRateLimiter;

const mongoose = require('mongoose');

const USER_ROLES = ['admin', 'user'];
// pending = tự đăng ký, chờ admin duyệt; disabled = admin khóa. Tài khoản cũ không có trường này được coi là active.
const ACTIVE_STATUS = 'active';
const PENDING_STATUS = 'pending';
const DISABLED_STATUS = 'disabled';
const USER_STATUSES = [ACTIVE_STATUS, PENDING_STATUS, DISABLED_STATUS];
const ADMIN_ROLE = 'admin';
// Lọc tài khoản đang hoạt động trong truy vấn: $in null khớp cả document cũ thiếu trường status.
const ACTIVE_STATUS_FILTER = Object.freeze({ status: { $in: [ACTIVE_STATUS, null] } });

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    status: { type: String, enum: USER_STATUSES, default: ACTIVE_STATUS }
});

/** Trạng thái hiệu lực của user (document lean cũ không có status thì là active). */
const effectiveStatus = (user) => user.status ?? ACTIVE_STATUS;

module.exports = mongoose.model('User', userSchema);
Object.assign(module.exports, {
    USER_ROLES, USER_STATUSES, ACTIVE_STATUS, PENDING_STATUS, DISABLED_STATUS, ADMIN_ROLE, ACTIVE_STATUS_FILTER, effectiveStatus
});

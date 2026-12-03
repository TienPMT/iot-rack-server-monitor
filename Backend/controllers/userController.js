const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ACTIVE_STATUS, ADMIN_ROLE, ACTIVE_STATUS_FILTER, effectiveStatus } = require('../models/User');
const { parsePagination } = require('../utils/pagination');
const { isObjectIdString } = require('../utils/objectId');
const { validateUserCreate, validateUserUpdate, UPDATABLE_FIELDS } = require('../utils/userValidator');
const { recordAudit, diffFields } = require('../services/auditLog');

const SALT_ROUNDS = 10;
const DUPLICATE_KEY = 11000;
// Không bao giờ đọc hash mật khẩu ra khỏi DB cho các API quản lý
const PUBLIC_FIELDS = 'username role status';
const SERVER_ERROR = { message: 'Loi may chu.' };

const toPublicUser = (user) => ({
    id: String(user._id),
    username: user.username,
    role: user.role,
    status: effectiveStatus(user),
    created_at: user._id.getTimestamp()
});

const isActiveAdmin = (user) => user.role === ADMIN_ROLE && effectiveStatus(user) === ACTIVE_STATUS;

// Danh sách tài khoản, mới nhất trước, phân trang (chỉ admin).
const listUsers = async (req, res) => {
    const { error, page, limit, skip } = parsePagination(req.query);
    if (error) return res.status(400).json({ message: error });

    try {
        const [users, total] = await Promise.all([
            User.find().select(PUBLIC_FIELDS).sort({ _id: -1 }).skip(skip).limit(limit).lean(),
            User.countDocuments()
        ]);
        res.json({ items: users.map(toPublicUser), page, limit, total });
    } catch (err) {
        console.error('Loi lay danh sach tai khoan:', err.message);
        res.status(500).json(SERVER_ERROR);
    }
};

// Admin tạo tài khoản: hoạt động ngay, không cần duyệt.
const createUser = async (req, res) => {
    const { error, value } = validateUserCreate(req.body);
    if (error) return res.status(400).json({ message: error });

    try {
        if (await User.exists({ username: value.username })) {
            return res.status(409).json({ message: 'Tài khoản đã tồn tại' });
        }
        const password = await bcrypt.hash(value.password, await bcrypt.genSalt(SALT_ROUNDS));
        const user = await User.create({ username: value.username, password, role: value.role, status: ACTIVE_STATUS });

        await recordAudit({ actor: req.user.username, action: 'user.create', target: user.username, detail: { role: user.role } });
        res.status(201).json(toPublicUser(user));
    } catch (err) {
        // Hai request cùng username chạy song song: unique index chặn bản thứ hai
        if (err.code === DUPLICATE_KEY) return res.status(409).json({ message: 'Tài khoản đã tồn tại' });
        console.error('Loi tao tai khoan:', err.message);
        res.status(500).json(SERVER_ERROR);
    }
};

// Đổi role/status (duyệt = status active, khóa = disabled). Admin không tự đổi được mình và luôn còn ít nhất một admin hoạt động.
const updateUser = async (req, res) => {
    const { id } = req.params;
    if (!isObjectIdString(id)) return res.status(400).json({ message: 'id không hợp lệ.' });
    const { errors, value } = validateUserUpdate(req.body);
    if (errors.length > 0) return res.status(400).json({ message: 'Dữ liệu không hợp lệ.', errors });

    try {
        const user = await User.findById(id).select(PUBLIC_FIELDS).lean();
        if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });

        const before = { ...user, status: effectiveStatus(user) };
        const changes = diffFields(before, value, UPDATABLE_FIELDS);
        if (Object.keys(changes).length === 0) return res.json(toPublicUser(before));

        // So với _id đã nạp: id trong URL có thể viết hoa, token luôn viết thường.
        if (String(user._id) === String(req.user.userId)) {
            return res.status(409).json({ message: 'Không thể tự đổi vai trò hoặc trạng thái của chính mình.' });
        }
        const after = { ...before, ...value };
        if (isActiveAdmin(before) && !isActiveAdmin(after)) {
            const otherActiveAdmins = await User.countDocuments({ _id: { $ne: user._id }, role: ADMIN_ROLE, ...ACTIVE_STATUS_FILTER });
            if (otherActiveAdmins === 0) {
                return res.status(409).json({ message: 'Phải còn ít nhất một quản trị viên đang hoạt động.' });
            }
        }

        const updated = await User.findByIdAndUpdate(id, { $set: value }, { returnDocument: 'after' }).select(PUBLIC_FIELDS).lean();
        if (!updated) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });

        await recordAudit({ actor: req.user.username, action: 'user.update', target: updated.username, detail: changes });
        res.json(toPublicUser(updated));
    } catch (err) {
        console.error('Loi cap nhat tai khoan:', err.message);
        res.status(500).json(SERVER_ERROR);
    }
};

module.exports = { listUsers, createUser, updateUser };

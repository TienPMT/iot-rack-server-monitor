const User = require('../models/User');
const { ACTIVE_STATUS, PENDING_STATUS, DISABLED_STATUS, effectiveStatus } = require('../models/User');
const { recordAudit } = require('../services/auditLog');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const config = require('../config/env');
const { validateRegistration, isNonEmptyString } = require('../utils/credentialValidator');

// Thông điệp chung cho tài khoản chưa được dùng: chỉ trả sau khi đúng mật khẩu nên không lộ tài khoản tồn tại.
const INACTIVE_LOGIN_MESSAGES = {
    [PENDING_STATUS]: 'Tài khoản đang chờ quản trị viên duyệt.',
    [DISABLED_STATUS]: 'Tài khoản đã bị khóa.'
};

const register = async (req, res) => {
    try {
        // Bỏ qua role từ body: tài khoản tự đăng ký luôn là user
        // req.body là undefined khi request không phải JSON (Express 5)
        const { username, password } = req.body ?? {};

        const validationError = validateRegistration({ username, password });
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ message: 'Tài khoản đã tồn tại' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({
            username,
            password: hashedPassword,
            role: 'user',
            // Tự đăng ký phải chờ admin duyệt (PATCH /api/users/:id) mới đăng nhập được
            status: PENDING_STATUS
        });

        await newUser.save();
        await recordAudit({ actor: username, action: 'user.register', target: username });
        res.status(201).json({ message: 'Đã gửi đăng ký, chờ quản trị viên duyệt.', status: PENDING_STATUS });
    } catch (error) {
        console.error('Loi dang ky:', error.message);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

const login = async (req, res) => {
    try {
        const { username, password } = req.body ?? {};
        if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
            return res.status(400).json({ message: 'Sai tài khoản hoặc mật khẩu' });
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ message: 'Sai tài khoản hoặc mật khẩu' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Sai tài khoản hoặc mật khẩu' });
        }

        const status = effectiveStatus(user);
        if (status !== ACTIVE_STATUS) {
            return res.status(403).json({ message: INACTIVE_LOGIN_MESSAGES[status], status });
        }

        // username trong token để ghi người gửi lệnh tay; token cũ không có trường này thì actor = null.
        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            config.JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.json({ message: 'Đăng nhập thành công', token, role: user.role });
    } catch (error) {
        console.error('Loi dang nhap:', error.message);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

module.exports = { register, login };
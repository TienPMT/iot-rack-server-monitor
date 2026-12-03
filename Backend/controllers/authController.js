const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const config = require('../config/env');
const { validateRegistration, isNonEmptyString } = require('../utils/credentialValidator');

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
            role: 'user'
        });

        await newUser.save();
        res.status(201).json({ message: 'Tạo tài khoản thành công' });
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
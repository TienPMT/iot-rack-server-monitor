const mongoose = require('mongoose');

const config = require('../config/env');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { validateRegistration } = require('../utils/credentialValidator');

const SALT_ROUNDS = 10;
const hashPassword = async (password) => bcrypt.hash(password, await bcrypt.genSalt(SALT_ROUNDS));

// Tạo admin hoặc nâng quyền user đã có; idempotent, không in mật khẩu.
// Khi nâng quyền thì đặt lại mật khẩu theo ADMIN_PASSWORD: /api/register công khai nên
// người khác có thể đã tự đăng ký trước username này với mật khẩu của họ.
const ensureAdmin = async (username, password) => {
    const existing = await User.findOne({ username });
    if (existing) {
        if (existing.role === 'admin') return 'unchanged';
        existing.role = 'admin';
        existing.password = await hashPassword(password);
        await existing.save();
        return 'promoted';
    }
    await User.create({ username, password: await hashPassword(password), role: 'admin' });
    return 'created';
};

const main = async () => {
    const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
    const validationError = validateRegistration({ username, password });
    if (validationError) {
        console.error(`Thiếu hoặc sai ADMIN_USERNAME/ADMIN_PASSWORD: ${validationError}`);
        process.exit(1);
    }

    try {
        await mongoose.connect(config.MONGO_URI);
        const result = await ensureAdmin(username, password);
        console.log(`Admin "${username}": ${result}`);
    } catch (error) {
        console.error('Không tạo được admin:', error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

if (require.main === module) {
    main();
}

module.exports = { ensureAdmin };

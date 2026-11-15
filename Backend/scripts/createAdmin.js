const mongoose = require('mongoose');

const config = require('../config/env');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { validateRegistration } = require('../utils/credentialValidator');

// Tạo admin hoặc nâng quyền user đã có; idempotent, không in mật khẩu
const ensureAdmin = async (username, password) => {
    const existing = await User.findOne({ username });
    if (existing) {
        if (existing.role === 'admin') return 'unchanged';
        existing.role = 'admin';
        await existing.save();
        return 'promoted';
    }
    const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
    await User.create({ username, password: hashedPassword, role: 'admin' });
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

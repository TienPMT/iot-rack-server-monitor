// Tiện ích cho test API: verifyToken tra user trong DB, nên token phải thuộc về một user thật.
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const UNUSED_HASH = 'not-a-real-bcrypt-hash';
let counter = 0;

/** Tạo user trong DB (mặc định active) và ký token giống /api/login. Trả { user, token, headers }. */
const createUserWithToken = async ({ role = 'user', status, username } = {}) => {
    counter += 1;
    const user = await User.create({
        username: username ?? `${role}_${process.pid}_${counter}`,
        password: UNUSED_HASH,
        role,
        ...(status ? { status } : {})
    });
    const token = jwt.sign({ userId: user._id, username: user.username, role: user.role }, process.env.JWT_SECRET);
    return { user, token, headers: { Authorization: `Bearer ${token}` } };
};

module.exports = { createUserWithToken };

const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const { ACTIVE_STATUS, effectiveStatus } = require('../models/User');
const { isObjectIdString } = require('../utils/objectId');

const BEARER_PREFIX = 'Bearer ';
const USER_FIELDS = 'username role status';
const INVALID_TOKEN = { message: 'Token không hợp lệ.' };
const ACCOUNT_INACTIVE = { message: 'Tài khoản không còn hiệu lực. Hãy đăng nhập lại.' };

// Ngoài chữ ký JWT còn tra user theo userId (một lần, theo _id) để token của tài khoản đã bị xóa,
// khóa hoặc chưa duyệt bị từ chối ngay, không phải chờ token hết hạn. Role lấy từ DB để hạ quyền có hiệu lực ngay.
const verifyToken = async (req, res, next) => {
    const header = req.header('Authorization');

    if (!header || !header.startsWith(BEARER_PREFIX)) {
        return res.status(401).json({ message: 'Từ chối truy cập. Không có token.' });
    }

    let payload;
    try {
        payload = jwt.verify(header.slice(BEARER_PREFIX.length), config.JWT_SECRET);
    } catch (error) {
        return res.status(401).json(INVALID_TOKEN);
    }
    if (!isObjectIdString(payload.userId)) return res.status(401).json(INVALID_TOKEN);

    try {
        const user = await User.findById(payload.userId, USER_FIELDS, { lean: true });
        if (!user || effectiveStatus(user) !== ACTIVE_STATUS) return res.status(401).json(ACCOUNT_INACTIVE);
        req.user = { ...payload, username: user.username, role: user.role };
    } catch (error) {
        console.error('Loi xac thuc token:', error.message);
        return res.status(500).json({ message: 'Lỗi server' });
    }
    next();
};

const isAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Cần quyền Admin để thực hiện thao tác này.' });
    }
    next();
};

module.exports = { verifyToken, isAdmin };

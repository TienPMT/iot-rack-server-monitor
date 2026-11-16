const jwt = require('jsonwebtoken');
const config = require('../config/env');

const BEARER_PREFIX = 'Bearer ';

const verifyToken = (req, res, next) => {
    const header = req.header('Authorization');

    if (!header || !header.startsWith(BEARER_PREFIX)) {
        return res.status(401).json({ message: 'Từ chối truy cập. Không có token.' });
    }

    try {
        req.user = jwt.verify(header.slice(BEARER_PREFIX.length), config.JWT_SECRET);
        next();
    } catch (error) {
        res.status(401).json({ message: 'Token không hợp lệ.' });
    }
};

const isAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Cần quyền Admin để thực hiện thao tác này.' });
    }
    next();
};

module.exports = { verifyToken, isAdmin };
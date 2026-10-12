const jwt = require('jsonwebtoken');
const { SECRET_KEY } = require('../controllers/authController');

const verifyToken = (req, res, next) => {
    const token = req.header('Authorization');
    
    if (!token) {
        return res.status(401).json({ message: 'Từ chối truy cập. Không có token.' });
    }

    try {
        const tokenWithoutBearer = token.replace('Bearer ', '');
        const verified = jwt.verify(tokenWithoutBearer, SECRET_KEY);
        req.user = verified;
        next();
    } catch (error) {
        res.status(400).json({ message: 'Token không hợp lệ.' });
    }
};

const isAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Cần quyền Admin để thực hiện thao tác này.' });
    }
    next();
};

module.exports = { verifyToken, isAdmin };
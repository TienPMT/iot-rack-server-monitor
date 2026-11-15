const express = require('express');
const router = express.Router();
const { getHealth, getHistory } = require('../controllers/dataController');
const { register, login } = require('../controllers/authController');
const { verifyToken, isAdmin } = require('../middlewares/authMiddleware');
const loginRateLimit = require('../middlewares/loginRateLimit');

router.post('/register', register);
router.post('/login', loginRateLimit, login);

router.get('/health', getHealth);
router.get('/history', verifyToken, getHistory);

module.exports = router;
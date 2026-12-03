const express = require('express');
const router = express.Router();
const { getHealth, getHistory } = require('../controllers/dataController');
const { getRules, updateRules } = require('../controllers/ruleController');
const { sendControl, getLastCommand, getCommandHistory } = require('../controllers/controlController');
const { getLatency } = require('../controllers/metricsController');
const { getDeviceStatus } = require('../controllers/deviceController');
const { register, login } = require('../controllers/authController');
const { verifyToken, isAdmin } = require('../middlewares/authMiddleware');
const loginRateLimit = require('../middlewares/loginRateLimit');

router.post('/register', register);
router.post('/login', loginRateLimit, login);

router.get('/health', getHealth);
router.get('/history', verifyToken, getHistory);
router.get('/rules', verifyToken, getRules);
router.put('/rules', verifyToken, isAdmin, updateRules);
router.post('/control', verifyToken, isAdmin, sendControl);
router.get('/control/last', verifyToken, getLastCommand);
router.get('/control/history', verifyToken, isAdmin, getCommandHistory);
router.get('/metrics/latency', verifyToken, getLatency);
router.get('/device/status', verifyToken, getDeviceStatus);

module.exports = router;
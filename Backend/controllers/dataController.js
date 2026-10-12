const SensorData = require('../models/SensorData');

const getHealth = (req, res) => {
    res.json({ status: 'OK', message: 'Backend Node.js đang hoạt động!' });
};

const getHistory = async (req, res) => {
    try {
        const history = await SensorData.find().sort({ timestamp: -1 }).limit(50);
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: 'Lỗi truy xuất CSDL' });
    }
};

module.exports = { getHealth, getHistory };
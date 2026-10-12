const express = require('express');
const cors = require('cors');

// Nhúng các module
const connectDB = require('./config/database');
const initMQTT = require('./services/mqttService');
const apiRoutes = require('./routes/api');

const app = express();
app.use(cors());
app.use(express.json());

// Khởi động Database
connectDB();

// Khởi động dịch vụ nghe MQTT
initMQTT();

// Khai báo các API
app.use('/api', apiRoutes);

// Khởi chạy Server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server Backend đang chạy tại http://localhost:${PORT}`);
});
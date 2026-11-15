const path = require('path');
const express = require('express');
const cors = require('cors');

const apiRoutes = require('./routes/api');

const FRONTEND_DIR = path.join(__dirname, '..', 'Frontend');

const app = express();
// Caddy trên EC2 chạy cùng máy: tin X-Forwarded-For từ loopback để req.ip là IP thật (cần cho loginRateLimit)
app.set('trust proxy', 'loopback');
app.use(cors());
app.use(express.json());

app.use('/api', apiRoutes);

// Phục vụ giao diện web cùng origin với API
app.use(express.static(FRONTEND_DIR));

module.exports = app;

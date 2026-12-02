const path = require('path');
const express = require('express');
const cors = require('cors');

const apiRoutes = require('./routes/api');

const { resolveFrontendPaths } = require('./utils/frontendDir');

// Thư mục giao diện chọn qua FRONTEND_DIR (mặc định Frontend)
const { frontendDir, configDir } = resolveFrontendPaths(process.env, path.join(__dirname, '..'));

const app = express();
// Caddy trên EC2 chạy cùng máy: tin X-Forwarded-For từ loopback để req.ip là IP thật (cần cho loginRateLimit)
app.set('trust proxy', 'loopback');
app.use(cors());
app.use(express.json());

app.use('/api', apiRoutes);

// Phục vụ giao diện web cùng origin với API
app.use(express.static(frontendDir));

// Bản React (dist/) không chứa config.js: lấy bản trên server ở Frontend/config.js
app.get('/config.js', (req, res, next) => {
    res.sendFile(path.join(configDir, 'config.js'), (err) => { if (err) next(); });
});

module.exports = app;

const config = require('./config/env');
const app = require('./app');
const connectDB = require('./config/database');
const initMQTT = require('./services/mqttService');
const { telemetryWatch, TELEMETRY_CHECK_INTERVAL_MS } = require('./services/telemetryWatch');

connectDB();
initMQTT();
// Chỉ chạy ở server (không ở app.js) để test không có timer; unref để không giữ tiến trình sống
setInterval(() => telemetryWatch.check(), TELEMETRY_CHECK_INTERVAL_MS).unref();

app.listen(config.PORT, () => {
    console.log(`Server Backend đang chạy tại http://localhost:${config.PORT}`);
});

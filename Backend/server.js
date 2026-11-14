const config = require('./config/env');
const app = require('./app');
const connectDB = require('./config/database');
const initMQTT = require('./services/mqttService');

connectDB();
initMQTT();

app.listen(config.PORT, () => {
    console.log(`Server Backend đang chạy tại http://localhost:${config.PORT}`);
});

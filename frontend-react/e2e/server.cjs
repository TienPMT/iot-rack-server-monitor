// Server cho E2E: phục vụ frontend-react/dist qua Backend/app.js (FRONTEND_DIR), không nối DB/MQTT.
// config.js tạm ghi ra thư mục temp ngoài repo; mọi /api bị chặn ở đây (test mock bằng page.route).
const fs = require('fs');
const os = require('os');
const path = require('path');

const { E2E_PORT, E2E_MQTT_URL } = require('./constants.cjs');

const repoRoot = path.resolve(__dirname, '..', '..');
const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rack-e2e-'));
fs.writeFileSync(
  path.join(cfgDir, 'config.js'),
  'window.RACK_CONFIG = ' +
    JSON.stringify({
      mqttUrl: E2E_MQTT_URL,
      mqttUsername: 'e2e',
      mqttPassword: 'e2e',
      telemetryTopic: 'rack01/telemetry',
    }) +
    ';\n'
);

// Giá trị giả chỉ để loadConfig không ném lỗi; server này không gọi connectDB/initMQTT.
Object.assign(process.env, {
  FRONTEND_DIR: 'frontend-react/dist',
  FRONTEND_CONFIG_DIR: cfgDir,
  MONGO_URI: 'mongodb://127.0.0.1:1/e2e-unused',
  JWT_SECRET: 'e2e-placeholder-not-a-secret',
  MQTT_URL: 'mqtt://127.0.0.1:1',
  MQTT_USER: 'e2e',
  MQTT_PASS: 'e2e',
});

const express = require('express');
const backendApp = require(path.join(repoRoot, 'Backend', 'app.js'));

const app = express();
// Không request /api nào được tới controller thật (không DB). Test nào quên mock sẽ thấy 418.
app.use('/api', (req, res) => res.status(418).json({ message: 'e2e: API not mocked: ' + req.method + ' ' + req.originalUrl }));
app.use(backendApp);

const server = app.listen(E2E_PORT, '127.0.0.1', () => {
  console.log('e2e server on http://127.0.0.1:' + E2E_PORT + ' (config ' + cfgDir + ')');
});

function cleanup() {
  try {
    fs.rmSync(cfgDir, { recursive: true, force: true });
  } catch (_) {
    /* ignore */
  }
}
process.on('exit', cleanup);
['SIGINT', 'SIGTERM'].forEach((sig) =>
  process.on(sig, () => {
    server.close();
    process.exit(0);
  })
);

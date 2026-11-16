const test = require('node:test');
const assert = require('node:assert/strict');

// app.js nạp config nên cần đủ biến môi trường giả (không cần Mongo/MQTT thật)
Object.assign(process.env, {
    MONGO_URI: 'mongodb://127.0.0.1:1/unused',
    JWT_SECRET: 'test-secret',
    MQTT_URL: 'mqtts://127.0.0.1:1',
    MQTT_USER: 'u',
    MQTT_PASS: 'p'
});
const app = require('../app');

test('serves Frontend/login.html with 200', async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    const { port } = server.address();

    const res = await fetch(`http://127.0.0.1:${port}/login.html`);

    assert.equal(res.status, 200);
});

test('serves /api/health without database', async (t) => {
    const server = app.listen(0);
    t.after(() => server.close());
    const { port } = server.address();

    const res = await fetch(`http://127.0.0.1:${port}/api/health`);

    assert.equal(res.status, 200);
});

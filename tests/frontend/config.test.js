const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadPage, DEFAULT_CONFIG } = require('./helpers/loadPage');

const storage = { token: 't', role: 'user' };

test('connects with RACK_CONFIG values', () => {
  const page = loadPage({ storage });
  try {
    assert.strictEqual(page.mqtt.calls.length, 1);
    const call = page.mqtt.calls[0];
    assert.strictEqual(call.url, DEFAULT_CONFIG.mqttUrl);
    assert.strictEqual(call.opts.username, DEFAULT_CONFIG.mqttUsername);
    assert.strictEqual(call.opts.password, DEFAULT_CONFIG.mqttPassword);
    page.mqtt.clients[0].emit('connect');
    assert.deepStrictEqual(page.mqtt.clients[0].subscriptions, ['rack01/telemetry']);
  } finally {
    page.close();
  }
});

test('missing config shows error and does not connect', () => {
  const page = loadPage({ storage, config: null });
  try {
    assert.strictEqual(page.mqtt.calls.length, 0);
    assert.match(page.document.getElementById('mqttStatus').textContent, /Thiếu cấu hình MQTT/);
  } finally {
    page.close();
  }
});

test('mqttStatus reflects disconnect, reconnect and error states', () => {
  const page = loadPage({ storage });
  try {
    const client = page.mqtt.clients[0];
    const status = () => page.document.getElementById('mqttStatus').textContent;
    client.emit('connect');
    assert.strictEqual(status(), 'Đã kết nối MQTT');
    client.emit('offline');
    assert.strictEqual(status(), 'Mất kết nối MQTT');
    client.emit('connect');
    assert.strictEqual(status(), 'Đã kết nối MQTT');
    client.emit('close');
    assert.strictEqual(status(), 'Mất kết nối MQTT');
    client.emit('reconnect');
    assert.strictEqual(status(), 'Đang kết nối lại MQTT...');
    client.emit('error', new Error('boom secret detail'));
    assert.strictEqual(status(), 'Lỗi kết nối MQTT');
  } finally {
    page.close();
  }
});

test('app.js has no hard-coded credentials', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '..', '..', 'Frontend', 'app.js'), 'utf8');
  assert.doesNotMatch(src, /emqxsl\.com|password:\s*'/);
});

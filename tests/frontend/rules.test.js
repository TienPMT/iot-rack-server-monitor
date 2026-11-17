const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadPage } = require('./helpers/loadPage');

const FRONTEND = path.resolve(__dirname, '..', '..', 'Frontend');
const storage = { token: 't', role: 'user' };
const TOPIC = 'rack01/telemetry';
const RULES = {
  fan_temp_threshold: 45,
  critical_temp_threshold: 50,
  humidity_alert_threshold: 85,
  mode: 'auto',
};

function emitReading(page, temperature, humidity) {
  page.mqtt.clients[0].emit(
    'message',
    TOPIC,
    Buffer.from(JSON.stringify({ temperature, humidity, water_leak: false }))
  );
}

test('tempLevel thresholds', () => {
  const page = loadPage({ storage });
  try {
    const { tempLevel } = page.window.RackDashboard;
    assert.strictEqual(tempLevel(44.9, RULES), 'normal');
    assert.strictEqual(tempLevel(45, RULES), 'warn');
    assert.strictEqual(tempLevel(49.9, RULES), 'warn');
    assert.strictEqual(tempLevel(50, RULES), 'critical');
  } finally {
    page.close();
  }
});

test('humidityLevel thresholds', () => {
  const page = loadPage({ storage });
  try {
    const { humidityLevel } = page.window.RackDashboard;
    assert.strictEqual(humidityLevel(84.9, RULES), 'normal');
    assert.strictEqual(humidityLevel(85, RULES), 'critical');
  } finally {
    page.close();
  }
});

test('no rules means normal', () => {
  const page = loadPage({ storage });
  try {
    const { tempLevel, humidityLevel } = page.window.RackDashboard;
    assert.strictEqual(tempLevel(99, null), 'normal');
    assert.strictEqual(humidityLevel(99, null), 'normal');
    assert.strictEqual(page.window.RackDashboard.state.rules, null);
  } finally {
    page.close();
  }
});

test('card colour follows rules after telemetry', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: RULES } },
  });
  try {
    await page.flush();
    const temp = page.document.getElementById('currentTemp');
    const hum = page.document.getElementById('currentHum');

    emitReading(page, 30, 50);
    assert.ok(!temp.classList.contains('text-warning'));
    assert.ok(!temp.classList.contains('text-danger'));
    assert.ok(!hum.classList.contains('text-danger'));

    emitReading(page, 46, 50);
    assert.ok(temp.classList.contains('text-warning'));
    assert.ok(!temp.classList.contains('text-danger'));

    emitReading(page, 51, 90);
    assert.ok(temp.classList.contains('text-danger'));
    assert.ok(!temp.classList.contains('text-warning'));
    assert.ok(hum.classList.contains('text-danger'));

    emitReading(page, 30, 50);
    assert.ok(!temp.classList.contains('text-danger'));
    assert.ok(!hum.classList.contains('text-danger'));
  } finally {
    page.close();
  }
});

test('rules arriving after a reading recolour the last reading', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: RULES } },
  });
  try {
    emitReading(page, 51, 50); // before rules response is processed
    const temp = page.document.getElementById('currentTemp');
    assert.ok(!temp.classList.contains('text-danger'));
    await page.flush();
    assert.ok(temp.classList.contains('text-danger'));
  } finally {
    page.close();
  }
});

test('failed rules request leaves rules null and colours normal', async () => {
  const page = loadPage({ storage });
  try {
    await page.flush();
    emitReading(page, 99, 99);
    assert.strictEqual(page.window.RackDashboard.state.rules, null);
    const temp = page.document.getElementById('currentTemp');
    assert.ok(!temp.classList.contains('text-danger'));
    assert.ok(!temp.classList.contains('text-warning'));
  } finally {
    page.close();
  }
});

test('app.js has no hard-coded 33', () => {
  const src = fs.readFileSync(path.join(FRONTEND, 'app.js'), 'utf8');
  assert.doesNotMatch(src, /\b33\b/);
});

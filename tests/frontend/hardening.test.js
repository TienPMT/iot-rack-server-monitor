const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

const adminStorage = { token: 't', role: 'admin' };
const TOPIC = 'rack01/telemetry';
const LOAD_FAIL_MSG = 'Không tải được cấu hình, tải lại trang để thử lại';

function putCalls(page) {
  return page.fetchCalls.filter((c) => c.method === 'PUT');
}

// ---- Finding 1: block rule save until rules are loaded ----
test('rules load failure disables save, shows message and sends no PUT', async () => {
  const page = loadPage({
    storage: adminStorage,
    fetchRoutes: { 'GET /api/rules': { status: 500, body: { error: 'x' } } },
  });
  try {
    await page.flush();
    const d = page.document;
    assert.strictEqual(d.getElementById('saveRules').disabled, true);
    const msg = d.getElementById('rulesMsg');
    assert.strictEqual(msg.textContent, LOAD_FAIL_MSG);
    assert.ok(msg.classList.contains('alert-danger'));
    await page.window.RackDashboard.saveRules();
    assert.strictEqual(putCalls(page).length, 0);
    assert.strictEqual(d.getElementById('saveRules').disabled, true);
  } finally {
    page.close();
  }
});

test('save button enabled once rules loaded', async () => {
  const page = loadPage({
    storage: adminStorage,
    fetchRoutes: {
      'GET /api/rules': {
        status: 200,
        body: {
          fan_temp_threshold: 40, critical_temp_threshold: 55, humidity_alert_threshold: 80,
          fan_rule_enabled: true, leak_alarm_enabled: false, humidity_alarm_enabled: true,
          critical_power_enabled: false, mode: 'manual',
        },
      },
    },
  });
  try {
    await page.flush();
    assert.strictEqual(page.document.getElementById('saveRules').disabled, false);
    assert.strictEqual(page.document.getElementById('rulesMsg').textContent, '');
  } finally {
    page.close();
  }
});

// ---- Finding 2: dashboard survives missing chart / MQTT libraries ----
test('MQTT library missing: badge still fetched, status message shown', async () => {
  const page = loadPage({
    storage: adminStorage,
    beforeScripts: (w) => { w.mqtt = undefined; },
    fetchRoutes: {
      'GET /api/device/status': { status: 200, body: { status: 'online', since: null, events: [] } },
      'GET /api/rules': { status: 200, body: { mode: 'auto' } },
    },
  });
  try {
    await page.flush();
    const d = page.document;
    assert.strictEqual(d.getElementById('mqttStatus').textContent, 'Không khởi tạo được MQTT');
    assert.ok(page.fetchCalls.some((c) => c.url === '/api/device/status'));
    assert.ok(page.fetchCalls.some((c) => c.url === '/api/rules'));
    assert.strictEqual(d.getElementById('userRole').textContent, 'Quản trị viên');
    assert.ok(!d.getElementById('controlCard').classList.contains('d-none'));
    assert.strictEqual(d.getElementById('deviceBadge').textContent, 'Thiết bị trực tuyến');
  } finally {
    page.close();
  }
});

test('mqtt.connect throwing shows status message and keeps rest working', async () => {
  const page = loadPage({
    storage: adminStorage,
    beforeScripts: (w) => { w.mqtt = { connect() { throw new Error('boom'); } }; },
  });
  try {
    await page.flush();
    assert.strictEqual(page.document.getElementById('mqttStatus').textContent, 'Không khởi tạo được MQTT');
    assert.ok(page.fetchCalls.some((c) => c.url === '/api/device/status'));
  } finally {
    page.close();
  }
});

test('Chart library missing: message shown, telemetry still updates cards', async () => {
  const page = loadPage({
    storage: adminStorage,
    beforeScripts: (w) => { w.Chart = undefined; },
    fetchRoutes: {
      'GET /api/device/status': { status: 200, body: { status: 'online', since: null, events: [] } },
    },
  });
  try {
    await page.flush();
    const d = page.document;
    assert.strictEqual(d.getElementById('historyMsg').textContent, 'Không tải được thư viện biểu đồ');
    assert.ok(page.fetchCalls.some((c) => c.url === '/api/device/status'));
    assert.doesNotThrow(() =>
      page.mqtt.clients[0].emit(
        'message', TOPIC, JSON.stringify({ temperature: 31, humidity: 52, water_leak: false })
      )
    );
    assert.strictEqual(d.getElementById('currentTemp').textContent, '31.0 °C');
    assert.strictEqual(d.getElementById('currentHum').textContent, '52.0 %');
    // history ranges must not throw without a chart
    await assert.doesNotReject(page.window.RackDashboard.selectRange('realtime'));
  } finally {
    page.close();
  }
});

test('Chart missing: history range with data does not throw', async () => {
  const page = loadPage({
    storage: adminStorage,
    beforeScripts: (w) => { w.Chart = undefined; },
    fetchRoutes: {
      'GET /api/history?range=1h': {
        status: 200,
        body: [{ timestamp: '2026-01-01T00:00:00Z', temperature: 30, humidity: 50 }],
      },
    },
  });
  try {
    await page.flush();
    await assert.doesNotReject(page.window.RackDashboard.selectRange('1h'));
    assert.strictEqual(page.document.getElementById('historyMsg').textContent, 'Không tải được thư viện biểu đồ');
  } finally {
    page.close();
  }
});

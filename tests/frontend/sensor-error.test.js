const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

const storage = { token: 't', role: 'user' };
const TOPIC = 'rack01/telemetry';
const SENSOR_ERROR_TEXT = 'Lỗi cảm biến';

function text(page, id) {
  return page.document.getElementById(id).textContent;
}

function emit(page, payload) {
  page.mqtt.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
}

function statusPage(body) {
  return loadPage({
    storage,
    fetchRoutes: { 'GET /api/device/status': { status: 200, body } },
  });
}

test('parseTelemetry returns a sensor-error result for a leak-only packet', () => {
  const page = loadPage({ storage });
  try {
    const { parseTelemetry } = page.window.RackDashboard;
    const parsed = parseTelemetry('{"water_leak":true,"sensor_error":"dht22"}');
    assert.strictEqual(parsed.sensor_error, 'dht22');
    assert.strictEqual(parsed.water_leak, true);
    assert.strictEqual(parsed.temperature, undefined);
    assert.strictEqual(parseTelemetry('{"sensor_error":"dht22"}'), null);
    assert.strictEqual(parseTelemetry('{"water_leak":false,"sensor_error":""}'), null);
    assert.strictEqual(
      parseTelemetry('{"temperature":1,"humidity":2,"water_leak":false}').sensor_error,
      undefined
    );
  } finally {
    page.close();
  }
});

test('sensor-error packet shows Lỗi cảm biến, clears levels, updates leak, skips chart', () => {
  const page = loadPage({ storage });
  try {
    emit(page, { temperature: 60, humidity: 50, water_leak: false });
    page.document.getElementById('currentTemp').classList.add('text-danger');
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 1);

    emit(page, { water_leak: true, sensor_error: 'dht22' });
    assert.strictEqual(text(page, 'currentTemp'), SENSOR_ERROR_TEXT);
    assert.strictEqual(text(page, 'currentHum'), SENSOR_ERROR_TEXT);
    for (const id of ['currentTemp', 'currentHum']) {
      const cl = page.document.getElementById(id).classList;
      assert.ok(!cl.contains('text-danger') && !cl.contains('text-warning'));
    }
    assert.strictEqual(text(page, 'currentWater'), 'CẢNH BÁO RÒ NƯỚC');
    assert.strictEqual(chart.data.labels.length, 1);
    assert.strictEqual(chart.data.datasets[0].data.length, 1);

    emit(page, { temperature: 30, humidity: 40, water_leak: false });
    assert.strictEqual(text(page, 'currentTemp'), '30.0 °C');
    assert.strictEqual(chart.data.labels.length, 2);
  } finally {
    page.close();
  }
});

test('loading rules after a sensor error does not break the cards', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: {
      'GET /api/rules': {
        status: 200,
        body: { fan_temp_threshold: 45, critical_temp_threshold: 50, humidity_alert_threshold: 80, mode: 'auto' },
      },
    },
  });
  try {
    emit(page, { water_leak: false, sensor_error: 'dht22' });
    await page.flush();
    assert.strictEqual(text(page, 'currentTemp'), SENSOR_ERROR_TEXT);
  } finally {
    page.close();
  }
});

test('badge shows Mất dữ liệu with last telemetry time when stale', async () => {
  const page = statusPage({
    status: 'online',
    last_telemetry_at: '2026-11-20T10:30:00Z',
    telemetry_stale: true,
    sensor_error: null,
  });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    const when = page.window.RackDashboard.formatVnDateTime('2026-11-20T10:30:00Z');
    assert.ok(when.length > 0);
    assert.strictEqual(el.textContent, `Mất dữ liệu (lần cuối ${when})`);
    assert.ok(el.classList.contains('bg-warning'));
    assert.ok(!el.classList.contains('bg-success'));
  } finally {
    page.close();
  }
});

test('badge shows Mất dữ liệu without time when last_telemetry_at is missing', async () => {
  const page = statusPage({ status: 'online', last_telemetry_at: null, telemetry_stale: true });
  try {
    await page.flush();
    assert.strictEqual(text(page, 'deviceBadge'), 'Mất dữ liệu');
  } finally {
    page.close();
  }
});

test('badge shows Lỗi cảm biến when not stale but sensor_error is set', async () => {
  const page = statusPage({ status: 'online', telemetry_stale: false, sensor_error: 'dht22' });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    assert.strictEqual(el.textContent, SENSOR_ERROR_TEXT);
    assert.ok(el.classList.contains('bg-warning'));
  } finally {
    page.close();
  }
});

test('stale wins over sensor_error', async () => {
  const page = statusPage({ status: 'online', telemetry_stale: true, sensor_error: 'dht22' });
  try {
    await page.flush();
    assert.ok(text(page, 'deviceBadge').startsWith('Mất dữ liệu'));
  } finally {
    page.close();
  }
});

test('offline wins over stale and sensor_error: red Thiết bị mất kết nối', async () => {
  const page = statusPage({ status: 'offline', telemetry_stale: true, sensor_error: 'dht22' });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    assert.strictEqual(el.textContent, 'Thiết bị mất kết nối');
    assert.ok(el.classList.contains('bg-danger'));
    assert.ok(!el.classList.contains('bg-warning'));
  } finally {
    page.close();
  }
});

test('offline wins over stale when sensor_error is not set', async () => {
  const page = statusPage({ status: 'offline', telemetry_stale: true, last_telemetry_at: null });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    assert.strictEqual(el.textContent, 'Thiết bị mất kết nối');
    assert.ok(el.classList.contains('bg-danger'));
  } finally {
    page.close();
  }
});

test('old backend response without new fields keeps online badge', async () => {
  const page = statusPage({ status: 'online', since: null, events: [] });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    assert.strictEqual(el.textContent, 'Thiết bị trực tuyến');
    assert.ok(el.classList.contains('bg-success'));
  } finally {
    page.close();
  }
});

test('history row with null temperature is skipped without breaking the chart', async () => {
  const rows = [
    { temperature: 25, humidity: 50, timestamp: '2026-11-17T00:00:00Z' },
    { temperature: null, humidity: null, water_leak: true, sensor_error: 'dht22', timestamp: '2026-11-17T00:30:00Z' },
    { temperature: 26, humidity: 51, timestamp: '2026-11-17T01:00:00Z' },
  ];
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows } },
  });
  try {
    page.document.querySelector('button[data-range="1h"]').click();
    await page.flush();
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 2);
    assert.deepStrictEqual(Array.from(chart.data.datasets[0].data), [25, 26]);
    assert.deepStrictEqual(Array.from(chart.data.datasets[1].data), [50, 51]);
    assert.strictEqual(text(page, 'historyMsg'), '');
  } finally {
    page.close();
  }
});

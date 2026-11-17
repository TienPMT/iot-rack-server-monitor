const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadPage } = require('./helpers/loadPage');

const FRONTEND = path.resolve(__dirname, '..', '..', 'Frontend');
const storage = { token: 't', role: 'user' };
const TOPIC = 'rack01/telemetry';

function text(page, id) {
  return page.document.getElementById(id).textContent;
}

test('no fake data leftovers', () => {
  const src =
    fs.readFileSync(path.join(FRONTEND, 'app.js'), 'utf8') +
    fs.readFileSync(path.join(FRONTEND, 'index.html'), 'utf8');
  assert.doesNotMatch(src, /generateFakeData|toggleDevice|Mock data|Math\.random\(\)\s*\*/);
});

test('cards show -- placeholders before data arrives', () => {
  const page = loadPage({ storage });
  try {
    assert.strictEqual(text(page, 'currentTemp'), '-- °C');
    assert.strictEqual(text(page, 'currentHum'), '-- %');
    assert.strictEqual(text(page, 'currentWater'), '--');
  } finally {
    page.close();
  }
});

test('no token redirects to login and does not connect MQTT', () => {
  const page = loadPage({ storage: {} });
  try {
    assert.deepStrictEqual(page.navigations, ['login.html']);
    assert.strictEqual(page.mqtt.calls.length, 0);
  } finally {
    page.close();
  }
});

test('telemetry message updates cards with one decimal', () => {
  const page = loadPage({ storage });
  try {
    page.mqtt.clients[0].emit(
      'message',
      TOPIC,
      Buffer.from('{"temperature":30.04,"humidity":48.79999924,"water_leak":false}')
    );
    assert.strictEqual(text(page, 'currentTemp'), '30.0 °C');
    assert.strictEqual(text(page, 'currentHum'), '48.8 %');
    assert.strictEqual(text(page, 'currentWater'), 'An toàn');
    assert.ok(page.document.getElementById('currentWater').classList.contains('text-success'));
  } finally {
    page.close();
  }
});

test('water leak true shows warning', () => {
  const page = loadPage({ storage });
  try {
    page.mqtt.clients[0].emit(
      'message',
      TOPIC,
      '{"temperature":30,"humidity":50,"water_leak":true}'
    );
    const el = page.document.getElementById('currentWater');
    assert.strictEqual(el.textContent, 'CẢNH BÁO RÒ NƯỚC');
    assert.ok(el.classList.contains('alert-text'));
  } finally {
    page.close();
  }
});

test('ignores invalid MQTT payloads', () => {
  const page = loadPage({ storage });
  try {
    const c = page.mqtt.clients[0];
    assert.doesNotThrow(() => c.emit('message', TOPIC, 'not json'));
    assert.doesNotThrow(() =>
      c.emit('message', TOPIC, '{"temperature":"30","humidity":50,"water_leak":false}')
    );
    assert.strictEqual(text(page, 'currentTemp'), '-- °C');
    assert.strictEqual(text(page, 'currentHum'), '-- %');
    assert.strictEqual(text(page, 'currentWater'), '--');
  } finally {
    page.close();
  }
});

test('parseTelemetry validates shape', () => {
  const page = loadPage({ storage });
  try {
    const { parseTelemetry } = page.window.RackDashboard;
    assert.deepStrictEqual(
      JSON.parse(JSON.stringify(parseTelemetry('{"temperature":1,"humidity":2,"water_leak":false}'))),
      { temperature: 1, humidity: 2, water_leak: false }
    );
    assert.strictEqual(parseTelemetry('{"temperature":1,"humidity":2,"water_leak":"no"}'), null);
    assert.strictEqual(parseTelemetry('{"temperature":null,"humidity":2,"water_leak":false}'), null);
    assert.strictEqual(parseTelemetry('null'), null);
    assert.strictEqual(page.window.RackDashboard.formatOneDecimal(48.79999924), '48.8');
  } finally {
    page.close();
  }
});

test('chart keeps last 20 realtime points', () => {
  const page = loadPage({ storage });
  try {
    const c = page.mqtt.clients[0];
    for (let i = 0; i < 25; i += 1) {
      c.emit('message', TOPIC, JSON.stringify({ temperature: 20 + i, humidity: 50, water_leak: false }));
    }
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 20);
    assert.strictEqual(chart.data.datasets[0].data.length, 20);
    assert.strictEqual(chart.data.datasets[1].data.length, 20);
    assert.strictEqual(chart.data.datasets[0].data[19], 44);
  } finally {
    page.close();
  }
});

for (const [status, label, cls] of [
  ['online', 'Thiết bị trực tuyến', 'bg-success'],
  ['offline', 'Thiết bị mất kết nối', 'bg-danger'],
  ['unknown', 'Chưa rõ trạng thái', 'bg-secondary'],
]) {
  test(`badge ${status}`, async () => {
    const page = loadPage({
      storage,
      fetchRoutes: {
        'GET /api/device/status': { status: 200, body: { status, since: null, events: [] } },
      },
    });
    try {
      await page.flush();
      const el = page.document.getElementById('deviceBadge');
      assert.strictEqual(el.textContent, label);
      assert.ok(el.classList.contains(cls));
      assert.ok(page.fetchCalls.some((c) => c.url === '/api/device/status'));
    } finally {
      page.close();
    }
  });
}

test('badge shows unknown on fetch error', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/device/status': { status: 500, body: { error: 'x' } } },
  });
  try {
    await page.flush();
    const el = page.document.getElementById('deviceBadge');
    assert.strictEqual(el.textContent, 'Chưa rõ trạng thái');
    assert.ok(el.classList.contains('bg-secondary'));
  } finally {
    page.close();
  }
});

test('device status polled every 15000 ms', () => {
  const page = loadPage({ storage });
  try {
    assert.strictEqual(page.window.RackDashboard.DEVICE_POLL_MS, 15000);
  } finally {
    page.close();
  }
});

test('role label shows Quản trị viên for admin', () => {
  const page = loadPage({ storage: { token: 't', role: 'admin' } });
  try {
    assert.strictEqual(text(page, 'userRole'), 'Quản trị viên');
  } finally {
    page.close();
  }
});

test('role label shows Người dùng for user', () => {
  const page = loadPage({ storage: { token: 't', role: 'user' } });
  try {
    assert.strictEqual(text(page, 'userRole'), 'Người dùng');
  } finally {
    page.close();
  }
});

test('logout clears session and navigates to login.html', () => {
  const page = loadPage({ storage: { token: 't', role: 'admin' } });
  try {
    page.document.getElementById('logoutBtn').click();
    assert.strictEqual(page.window.localStorage.getItem('token'), null);
    assert.strictEqual(page.window.localStorage.getItem('role'), null);
    assert.deepStrictEqual(page.navigations, ['login.html']);
  } finally {
    page.close();
  }
});

test('chart axes do not clip real readings', () => {
  const page = loadPage({ storage });
  try {
    const { scales } = page.window.RackDashboard.chart.config.options;
    assert.strictEqual(scales.y.min, undefined);
    assert.strictEqual(scales.y.max, undefined);
    assert.strictEqual(scales.y.suggestedMin, 20);
    assert.strictEqual(scales.y.suggestedMax, 50);
    assert.strictEqual(scales.y1.min, 0);
    assert.strictEqual(scales.y1.max, 100);
    assert.strictEqual(scales.y1.suggestedMin, undefined);
    assert.strictEqual(scales.y1.suggestedMax, undefined);
  } finally {
    page.close();
  }
});

test('chart datasets use monotone interpolation (no overshoot between points)', () => {
  const page = loadPage({ storage });
  try {
    const { datasets } = page.window.RackDashboard.chart.config.data;
    assert.strictEqual(datasets.length, 2);
    for (const ds of datasets) assert.strictEqual(ds.cubicInterpolationMode, 'monotone');
  } finally {
    page.close();
  }
});

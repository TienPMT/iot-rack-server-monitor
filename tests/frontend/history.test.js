const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

const storage = { token: 't', role: 'user' };
const TOPIC = 'rack01/telemetry';
const EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
const ERROR_MSG = 'Không tải được lịch sử';

function rows() {
  return [
    { temperature: 25.04, humidity: 50.06, water_leak: false, timestamp: '2026-11-17T00:00:00Z' },
    { temperature: 26, humidity: 51, water_leak: false, timestamp: '2026-11-17T01:00:00Z' },
  ];
}

function btn(page, range) {
  return page.document.querySelector(`button[data-range="${range}"]`);
}

function msg(page) {
  return page.document.getElementById('historyMsg').textContent;
}

function emitLive(page, t, h) {
  page.mqtt.clients[0].emit(
    'message',
    TOPIC,
    Buffer.from(JSON.stringify({ temperature: t, humidity: h, water_leak: false }))
  );
}

test('range buttons exist with Vietnamese text', () => {
  const page = loadPage({ storage });
  try {
    assert.strictEqual(btn(page, 'realtime').textContent.trim(), 'Realtime');
    assert.strictEqual(btn(page, '1h').textContent.trim(), '1 giờ');
    assert.strictEqual(btn(page, '24h').textContent.trim(), '24 giờ');
    assert.strictEqual(btn(page, '7d').textContent.trim(), '7 ngày');
    assert.ok(btn(page, 'realtime').classList.contains('active'));
  } finally {
    page.close();
  }
});

test('click 1h fetches /api/history?range=1h', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows() } },
  });
  try {
    btn(page, '1h').click();
    await page.flush();
    assert.ok(page.fetchCalls.some((c) => c.method === 'GET' && c.url.includes('/api/history?range=1h')));
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 2);
    assert.deepStrictEqual(Array.from(chart.data.datasets[0].data), [25, 26]);
    assert.deepStrictEqual(Array.from(chart.data.datasets[1].data), [50.1, 51]);
    assert.strictEqual(page.window.RackDashboard.state.mode, '1h');
    assert.strictEqual(msg(page), '');
  } finally {
    page.close();
  }
});

test('active button gets class active', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=24h': { status: 200, body: rows() } },
  });
  try {
    btn(page, '24h').click();
    await page.flush();
    assert.ok(btn(page, '24h').classList.contains('active'));
    assert.ok(!btn(page, 'realtime').classList.contains('active'));
    assert.ok(!btn(page, '1h').classList.contains('active'));
    assert.ok(!btn(page, '7d').classList.contains('active'));
  } finally {
    page.close();
  }
});

test('labels use Vietnam time', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: {
      'GET /api/history?range=1h': { status: 200, body: [rows()[0]] },
      'GET /api/history?range=24h': { status: 200, body: [rows()[0]] },
    },
  });
  try {
    btn(page, '1h').click();
    await page.flush();
    const chart = page.window.RackDashboard.chart;
    assert.ok(chart.data.labels[0].includes('07:00'), chart.data.labels[0]);

    btn(page, '24h').click();
    await page.flush();
    assert.ok(chart.data.labels[0].includes('07:00'), chart.data.labels[0]);
    assert.ok(chart.data.labels[0].includes('17'), chart.data.labels[0]);
    assert.ok(page.window.RackDashboard.formatVnDateTime('2026-11-17T00:00:00Z').includes('07:00'));
  } finally {
    page.close();
  }
});

test('history mode ignores live points for chart but updates cards', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows() } },
  });
  try {
    btn(page, '1h').click();
    await page.flush();
    const chart = page.window.RackDashboard.chart;
    emitLive(page, 33, 44);
    assert.strictEqual(chart.data.labels.length, 2);
    assert.strictEqual(chart.data.datasets[0].data.length, 2);
    assert.strictEqual(page.document.getElementById('currentTemp').textContent, '33.0 °C');
    assert.strictEqual(page.document.getElementById('currentHum').textContent, '44.0 %');
  } finally {
    page.close();
  }
});

test('back to realtime clears chart and resumes appending', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows() } },
  });
  try {
    btn(page, '1h').click();
    await page.flush();
    btn(page, 'realtime').click();
    await page.flush();
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 0);
    assert.strictEqual(chart.data.datasets[0].data.length, 0);
    assert.strictEqual(chart.data.datasets[1].data.length, 0);
    assert.strictEqual(page.window.RackDashboard.state.mode, 'realtime');
    assert.ok(btn(page, 'realtime').classList.contains('active'));
    emitLive(page, 30, 40);
    assert.strictEqual(chart.data.labels.length, 1);
    assert.deepStrictEqual(Array.from(chart.data.datasets[0].data), [30]);
  } finally {
    page.close();
  }
});

test('empty history shows message', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=7d': { status: 200, body: [] } },
  });
  try {
    btn(page, '7d').click();
    await page.flush();
    assert.strictEqual(msg(page), EMPTY_MSG);
    assert.strictEqual(page.window.RackDashboard.chart.data.labels.length, 0);
  } finally {
    page.close();
  }
});

test('400/500 shows Không tải được lịch sử and empties chart', async () => {
  for (const status of [400, 500]) {
    const page = loadPage({
      storage,
      fetchRoutes: {
        'GET /api/history?range=1h': { status: 200, body: rows() },
        'GET /api/history?range=24h': { status, body: { error: 'x' } },
      },
    });
    try {
      btn(page, '1h').click();
      await page.flush();
      btn(page, '24h').click();
      await page.flush();
      assert.strictEqual(msg(page), ERROR_MSG, `status ${status}`);
      const chart = page.window.RackDashboard.chart;
      assert.strictEqual(chart.data.labels.length, 0);
      assert.strictEqual(chart.data.datasets[0].data.length, 0);
      assert.strictEqual(chart.data.datasets[1].data.length, 0);
    } finally {
      page.close();
    }
  }
});

test('message is cleared on success with data and on realtime', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: {
      'GET /api/history?range=7d': { status: 200, body: [] },
      'GET /api/history?range=1h': { status: 200, body: rows() },
    },
  });
  try {
    btn(page, '7d').click();
    await page.flush();
    assert.strictEqual(msg(page), EMPTY_MSG);
    btn(page, '1h').click();
    await page.flush();
    assert.strictEqual(msg(page), '');
    btn(page, '7d').click();
    await page.flush();
    assert.strictEqual(msg(page), EMPTY_MSG);
    btn(page, 'realtime').click();
    await page.flush();
    assert.strictEqual(msg(page), '');
  } finally {
    page.close();
  }
});

test('all rows invalid shows empty message', async () => {
  const bad = [
    { temperature: null, humidity: 50, timestamp: '2026-11-17T00:00:00Z' },
    { temperature: 25, humidity: 'x', timestamp: '2026-11-17T01:00:00Z' },
  ];
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: bad } },
  });
  try {
    btn(page, '1h').click();
    await page.flush();
    assert.strictEqual(msg(page), EMPTY_MSG);
    assert.strictEqual(page.window.RackDashboard.chart.data.labels.length, 0);
  } finally {
    page.close();
  }
});

test('clicking Realtime while already realtime keeps the chart', async () => {
  const page = loadPage({ storage });
  try {
    emitLive(page, 30, 40);
    emitLive(page, 31, 41);
    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 2);
    btn(page, 'realtime').click();
    await page.flush();
    assert.strictEqual(chart.data.labels.length, 2);
    assert.deepStrictEqual(Array.from(chart.data.datasets[0].data), [30, 31]);
    assert.ok(btn(page, 'realtime').classList.contains('active'));
    assert.strictEqual(page.window.RackDashboard.state.mode, 'realtime');
  } finally {
    page.close();
  }
});

test('historyMsg is a block element', () => {
  const page = loadPage({ storage });
  try {
    assert.ok(page.document.getElementById('historyMsg').classList.contains('d-block'));
  } finally {
    page.close();
  }
});

test('stale history response is ignored (latest click wins)', async () => {
  const page = loadPage({ storage });
  try {
    const pending = {};
    page.window.fetch = (url) =>
      new Promise((resolve) => {
        const range = new URL(String(url), 'http://localhost/').searchParams.get('range');
        pending[range] = (body) =>
          resolve({
            status: 200,
            ok: true,
            json: async () => body,
            text: async () => JSON.stringify(body),
          });
      });

    btn(page, '1h').click();
    btn(page, '24h').click();
    await page.flush();
    // Latest (24h) resolves first, then the stale 1h response arrives late.
    pending['24h']([rows()[1]]);
    await page.flush();
    pending['1h'](rows());
    await page.flush();

    const chart = page.window.RackDashboard.chart;
    assert.strictEqual(chart.data.labels.length, 1);
    assert.deepStrictEqual(Array.from(chart.data.datasets[0].data), [26]);
    assert.strictEqual(page.window.RackDashboard.state.mode, '24h');
    assert.ok(btn(page, '24h').classList.contains('active'));
  } finally {
    page.close();
  }
});

test('stale history response does not draw after switching to realtime', async () => {
  const page = loadPage({ storage });
  try {
    let resolveHist;
    page.window.fetch = () =>
      new Promise((resolve) => {
        resolveHist = () =>
          resolve({ status: 200, ok: true, json: async () => rows(), text: async () => '[]' });
      });
    btn(page, '1h').click();
    await page.flush();
    btn(page, 'realtime').click();
    await page.flush();
    resolveHist();
    await page.flush();
    assert.strictEqual(page.window.RackDashboard.chart.data.labels.length, 0);
  } finally {
    page.close();
  }
});

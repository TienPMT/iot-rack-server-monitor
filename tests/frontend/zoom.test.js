const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadPage } = require('./helpers/loadPage');

const storage = { token: 't', role: 'user' };
const rows = [
  { temperature: 25, humidity: 50, water_leak: false, timestamp: '2026-11-17T00:00:00Z' },
  { temperature: 26, humidity: 51, water_leak: false, timestamp: '2026-11-17T01:00:00Z' },
];

function withResetSpy(window) {
  window.Chart.prototype.resetZoom = function () {
    this.resetCount = (this.resetCount || 0) + 1;
  };
}

test('index.html loads chartjs-plugin-zoom after chart.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'Frontend', 'index.html'), 'utf8');
  const chartIdx = html.indexOf('chart.js@');
  const zoomIdx = html.search(/chartjs-plugin-zoom@\d+\.\d+\.\d+\//);
  assert.ok(chartIdx !== -1, 'chart.js script missing');
  assert.ok(zoomIdx > chartIdx, 'zoom plugin must load after chart.js');
});

test('chart enables wheel zoom and pan on x axis', () => {
  const page = loadPage({ storage });
  try {
    const zoom = page.window.RackDashboard.chart.config.options.plugins.zoom;
    assert.strictEqual(zoom.zoom.wheel.enabled, true);
    assert.strictEqual(zoom.zoom.mode, 'x');
    assert.strictEqual(zoom.pan.enabled, true);
    assert.strictEqual(zoom.pan.mode, 'x');
  } finally {
    page.close();
  }
});

test('switching range resets zoom', async () => {
  const page = loadPage({
    storage,
    beforeScripts: withResetSpy,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows } },
  });
  try {
    page.document.querySelector('button[data-range="1h"]').click();
    await page.flush();
    assert.ok(page.window.RackDashboard.chart.resetCount >= 1);
  } finally {
    page.close();
  }
});

test('double-click on chart resets zoom', () => {
  const page = loadPage({ storage, beforeScripts: withResetSpy });
  try {
    const canvas = page.document.getElementById('historyChart');
    canvas.dispatchEvent(new page.window.MouseEvent('dblclick', { bubbles: true }));
    assert.strictEqual(page.window.RackDashboard.chart.resetCount, 1);
  } finally {
    page.close();
  }
});

test('works when zoom plugin missing (no resetZoom method)', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/history?range=1h': { status: 200, body: rows } },
  });
  try {
    page.document.querySelector('button[data-range="1h"]').click();
    await page.flush();
    page.document.getElementById('historyChart')
      .dispatchEvent(new page.window.MouseEvent('dblclick', { bubbles: true }));
    assert.strictEqual(page.window.RackDashboard.chart.data.labels.length, 2);
  } finally {
    page.close();
  }
});

// Stub of the zoom plugin API on the category x axis: the plugin keeps the
// zoom window as label indexes in options.scales.x.min/max.
function withZoomApi(window) {
  const Base = window.Chart;
  window.Chart = class extends Base {
    constructor(ctx, cfg) {
      super(ctx, cfg);
      this.options = cfg.options;
      this.options.scales.x = this.options.scales.x || {};
      this.zoomCalls = [];
      this.resetCount = 0;
    }
    zoomScale(id, range) {
      this.zoomCalls.push({ id, min: range.min, max: range.max });
      this.options.scales[id].min = range.min;
      this.options.scales[id].max = range.max;
    }
    resetZoom() {
      this.resetCount += 1;
      delete this.options.scales.x.min;
      delete this.options.scales.x.max;
    }
  };
}

function push(dash, n) {
  for (let i = 0; i < n; i++) {
    dash.applyTelemetry({ temperature: 25, humidity: 50, water_leak: false });
  }
}

test('realtime: zoomed window keeps the same points when old points shift out', () => {
  const page = loadPage({ storage, beforeScripts: withZoomApi });
  try {
    const dash = page.window.RackDashboard;
    push(dash, 20); // buffer full (MAX_POINTS)
    const x = dash.chart.options.scales.x;
    x.min = 5; // user zoomed into the middle
    x.max = 14;
    push(dash, 1); // one point shifted out on the left
    assert.strictEqual(dash.chart.data.labels.length, 20);
    assert.deepStrictEqual([x.min, x.max], [4, 13]);
  } finally {
    page.close();
  }
});

test('realtime: zoomed window on the newest point follows new points', () => {
  const page = loadPage({ storage, beforeScripts: withZoomApi });
  try {
    const dash = page.window.RackDashboard;
    push(dash, 10);
    const x = dash.chart.options.scales.x;
    x.min = 5;
    x.max = 9; // newest point visible
    push(dash, 1);
    assert.deepStrictEqual([x.min, x.max], [6, 10]);
  } finally {
    page.close();
  }
});

test('realtime: a no-op zoom on few points does not freeze the x axis', () => {
  const page = loadPage({ storage, beforeScripts: withZoomApi });
  try {
    const dash = page.window.RackDashboard;
    push(dash, 2);
    const x = dash.chart.options.scales.x;
    x.min = 0; // wheel with 2 points: plugin pins the full range
    x.max = 1;
    push(dash, 3);
    assert.strictEqual(x.min, undefined);
    assert.strictEqual(x.max, undefined);
    assert.ok(dash.chart.resetCount >= 1);
  } finally {
    page.close();
  }
});

test('visible reset-zoom button resets the chart zoom', () => {
  const page = loadPage({ storage, beforeScripts: withResetSpy });
  try {
    const btn = page.document.getElementById('resetZoomBtn');
    assert.ok(btn, 'reset zoom button missing');
    assert.match(btn.textContent, /Đặt lại zoom/);
    btn.click();
    assert.strictEqual(page.window.RackDashboard.chart.resetCount, 1);
  } finally {
    page.close();
  }
});

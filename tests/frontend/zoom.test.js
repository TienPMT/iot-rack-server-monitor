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

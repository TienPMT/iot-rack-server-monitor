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

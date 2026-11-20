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
    // strict comparison, same as the backend rule engine
    assert.strictEqual(tempLevel(45, RULES), 'normal');
    assert.strictEqual(tempLevel(45.1, RULES), 'warn');
    assert.strictEqual(tempLevel(50, RULES), 'warn');
    assert.strictEqual(tempLevel(50.1, RULES), 'critical');
  } finally {
    page.close();
  }
});

test('humidityLevel thresholds', () => {
  const page = loadPage({ storage });
  try {
    const { humidityLevel } = page.window.RackDashboard;
    assert.strictEqual(humidityLevel(85, RULES), 'normal');
    assert.strictEqual(humidityLevel(85.1, RULES), 'critical');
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

// ---- Task 8: admin rule configuration card ----
const adminStorage = { token: 't', role: 'admin' };
const FULL_RULES = {
  _id: 'abc',
  singleton: 'main',
  __v: 0,
  fan_temp_threshold: 40,
  critical_temp_threshold: 55,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: false,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'manual',
};
const ALLOWED = [
  'fan_temp_threshold', 'critical_temp_threshold', 'humidity_alert_threshold',
  'fan_rule_enabled', 'leak_alarm_enabled', 'humidity_alarm_enabled',
  'critical_power_enabled', 'mode',
];

function adminPage(putRoute) {
  const fetchRoutes = { 'GET /api/rules': { status: 200, body: FULL_RULES } };
  if (putRoute) fetchRoutes['PUT /api/rules'] = putRoute;
  return loadPage({ storage: adminStorage, fetchRoutes });
}

function putCalls(page) {
  return page.fetchCalls.filter((c) => c.method === 'PUT');
}

test('rules card hidden for role user', async () => {
  const page = loadPage({
    storage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: FULL_RULES } },
  });
  try {
    await page.flush();
    assert.ok(page.document.getElementById('rulesCard').classList.contains('d-none'));
  } finally {
    page.close();
  }
});

test('admin sees rules form filled from GET /api/rules', async () => {
  const page = adminPage();
  try {
    await page.flush();
    const d = page.document;
    assert.ok(!d.getElementById('rulesCard').classList.contains('d-none'));
    assert.strictEqual(d.getElementById('fan_temp_threshold').value, '40');
    assert.strictEqual(d.getElementById('critical_temp_threshold').value, '55');
    assert.strictEqual(d.getElementById('humidity_alert_threshold').value, '80');
    assert.strictEqual(d.getElementById('fan_rule_enabled').checked, true);
    assert.strictEqual(d.getElementById('leak_alarm_enabled').checked, false);
    assert.strictEqual(d.getElementById('humidity_alarm_enabled').checked, true);
    assert.strictEqual(d.getElementById('critical_power_enabled').checked, false);
    assert.strictEqual(d.getElementById('mode').value, 'manual');
  } finally {
    page.close();
  }
});

test('save sends PUT with numbers and booleans only', async () => {
  const page = adminPage({ status: 200, body: FULL_RULES });
  try {
    await page.flush();
    const d = page.document;
    d.getElementById('fan_temp_threshold').value = '42.5';
    d.getElementById('leak_alarm_enabled').checked = true;
    await page.window.RackDashboard.saveRules();
    const calls = putCalls(page);
    assert.strictEqual(calls.length, 1);
    assert.match(calls[0].url, /\/api\/rules$/);
    const body = JSON.parse(calls[0].body);
    assert.deepStrictEqual(Object.keys(body).sort(), ALLOWED.slice().sort());
    assert.strictEqual(body.fan_temp_threshold, 42.5);
    assert.strictEqual(body.critical_temp_threshold, 55);
    assert.strictEqual(body.humidity_alert_threshold, 80);
    assert.strictEqual(body.fan_rule_enabled, true);
    assert.strictEqual(body.leak_alarm_enabled, true);
    assert.strictEqual(body.humidity_alarm_enabled, true);
    assert.strictEqual(body.critical_power_enabled, false);
    assert.strictEqual(body.mode, 'manual');
  } finally {
    page.close();
  }
});

test('client blocks fan >= critical without request', async () => {
  const page = adminPage({ status: 200, body: FULL_RULES });
  try {
    await page.flush();
    const d = page.document;
    d.getElementById('fan_temp_threshold').value = '60';
    await page.window.RackDashboard.saveRules();
    assert.strictEqual(putCalls(page).length, 0);
    const msg = d.getElementById('rulesMsg');
    assert.ok(msg.classList.contains('alert-danger'));
    assert.match(msg.textContent, /Ngưỡng bật quạt phải nhỏ hơn ngưỡng nguy hiểm/);
  } finally {
    page.close();
  }
});

test('validateRuleForm checks range and finiteness', () => {
  const page = loadPage({ storage: adminStorage });
  try {
    const { validateRuleForm } = page.window.RackDashboard;
    assert.deepStrictEqual(
      Array.from(validateRuleForm({
        fan_temp_threshold: 40, critical_temp_threshold: 50, humidity_alert_threshold: 80,
      })),
      []
    );
    const errs = Array.from(validateRuleForm({
      fan_temp_threshold: NaN, critical_temp_threshold: 101, humidity_alert_threshold: -1,
    }));
    assert.strictEqual(errs.length, 3);
    errs.forEach((e) => assert.match(e, /phải từ 0 đến 100/));
  } finally {
    page.close();
  }
});

test('400 shows server errors list', async () => {
  const page = adminPage({
    status: 400,
    body: { message: 'Dữ liệu không hợp lệ', errors: ['Lỗi một', 'Lỗi hai'] },
  });
  try {
    await page.flush();
    await page.window.RackDashboard.saveRules();
    const msg = page.document.getElementById('rulesMsg');
    assert.ok(msg.classList.contains('alert-danger'));
    const items = Array.from(msg.querySelectorAll('li')).map((li) => li.textContent);
    assert.deepStrictEqual(items, ['Lỗi một', 'Lỗi hai']);
    assert.strictEqual(page.document.getElementById('saveRules').disabled, false);
  } finally {
    page.close();
  }
});

test('403 shows Cần quyền Admin', async () => {
  const page = adminPage({ status: 403, body: { message: 'Cần quyền Admin để thực hiện thao tác này.' } });
  try {
    await page.flush();
    await page.window.RackDashboard.saveRules();
    const msg = page.document.getElementById('rulesMsg');
    assert.match(msg.textContent, /Cần quyền Admin/);
    assert.ok(msg.classList.contains('alert-danger'));
  } finally {
    page.close();
  }
});

test('server failure shows generic message', async () => {
  const page = adminPage({ status: 500, body: { message: 'boom' } });
  try {
    await page.flush();
    await page.window.RackDashboard.saveRules();
    assert.match(
      page.document.getElementById('rulesMsg').textContent,
      /Không lưu được cấu hình, thử lại sau/
    );
  } finally {
    page.close();
  }
});

test('success shows Đã lưu cấu hình and updates state.rules', async () => {
  const updated = { ...FULL_RULES, fan_temp_threshold: 30 };
  const page = adminPage({ status: 200, body: updated });
  try {
    await page.flush();
    emitReading(page, 35, 50);
    const temp = page.document.getElementById('currentTemp');
    assert.ok(!temp.classList.contains('text-warning'));
    await page.window.RackDashboard.saveRules();
    const msg = page.document.getElementById('rulesMsg');
    assert.match(msg.textContent, /Đã lưu cấu hình/);
    assert.ok(msg.classList.contains('alert-success'));
    assert.strictEqual(page.window.RackDashboard.state.rules.fan_temp_threshold, 30);
    assert.ok(temp.classList.contains('text-warning'));
    assert.strictEqual(page.document.getElementById('saveRules').disabled, false);
  } finally {
    page.close();
  }
});

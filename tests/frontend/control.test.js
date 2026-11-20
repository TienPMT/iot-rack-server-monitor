const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

const adminStorage = { token: 't', role: 'admin' };
const userStorage = { token: 't', role: 'user' };

const RULES = {
  fan_temp_threshold: 40,
  critical_temp_threshold: 55,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: false,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'manual',
};

function adminPage(controlRoute, rules = RULES, extraRoutes = {}) {
  const fetchRoutes = { ...extraRoutes };
  if (rules) fetchRoutes['GET /api/rules'] = { status: 200, body: rules };
  if (controlRoute) fetchRoutes['POST /api/control'] = controlRoute;
  return loadPage({ storage: adminStorage, fetchRoutes });
}

function postCalls(page) {
  return page.fetchCalls.filter((c) => c.method === 'POST' && /\/api\/control$/.test(c.url));
}

function setSelects(page, fan, alarm) {
  page.document.getElementById('fanCmd').value = fan;
  page.document.getElementById('alarmCmd').value = alarm;
}

test('control card hidden for role user', async () => {
  const page = loadPage({
    storage: userStorage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: RULES } },
  });
  try {
    await page.flush();
    assert.ok(page.document.getElementById('controlCard').classList.contains('d-none'));
  } finally {
    page.close();
  }
});

test('control card visible for admin with defaults OFF', async () => {
  const page = adminPage();
  try {
    await page.flush();
    const d = page.document;
    assert.ok(!d.getElementById('controlCard').classList.contains('d-none'));
    assert.strictEqual(d.getElementById('fanCmd').value, 'OFF');
    assert.strictEqual(d.getElementById('alarmCmd').value, 'OFF');
    assert.strictEqual(d.getElementById('sendCmd').textContent.trim(), 'Gửi lệnh');
    assert.strictEqual(d.getElementById('lastCmd').textContent, 'Chưa gửi lệnh nào trong phiên này');
    const opts = Array.from(d.getElementById('fanCmd').options).map((o) => [o.value, o.textContent]);
    assert.deepStrictEqual(opts, [['ON', 'Bật'], ['OFF', 'Tắt']]);
  } finally {
    page.close();
  }
});

test('sends both fan and alarm', async () => {
  const page = adminPage({ status: 200, body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'c1' } });
  try {
    await page.flush();
    setSelects(page, 'ON', 'OFF');
    await page.window.RackDashboard.sendControl();
    const calls = postCalls(page);
    assert.strictEqual(calls.length, 1);
    assert.deepStrictEqual(JSON.parse(calls[0].body), { fan: 'ON', alarm: 'OFF' });

    setSelects(page, 'OFF', 'ON');
    await page.window.RackDashboard.sendControl();
    assert.deepStrictEqual(JSON.parse(postCalls(page)[1].body), { fan: 'OFF', alarm: 'ON' });
  } finally {
    page.close();
  }
});

test('200 shows Lệnh gần nhất from response', async () => {
  const page = adminPage({
    status: 200,
    body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'abc-123' },
  });
  try {
    await page.flush();
    // Selects differ from the response on purpose: text must come from the response.
    setSelects(page, 'OFF', 'ON');
    page.document.getElementById('controlMsg').textContent = 'old';
    await page.window.RackDashboard.sendControl();
    assert.strictEqual(
      page.document.getElementById('lastCmd').textContent,
      'Lệnh gần nhất: quạt ON, còi OFF (cmd_id abc-123)'
    );
    assert.strictEqual(page.document.getElementById('controlMsg').textContent, '');
  } finally {
    page.close();
  }
});

test('409 shows auto-mode message', async () => {
  const page = adminPage({ status: 409, body: { message: 'Đang ở chế độ tự động...' } }, { ...RULES, mode: 'auto' });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    const msg = page.document.getElementById('controlMsg');
    assert.strictEqual(
      msg.textContent,
      'Đang ở chế độ Tự động: hãy chuyển sang Thủ công trong Cấu hình quy tắc trước khi điều khiển tay.'
    );
    assert.strictEqual(
      page.document.getElementById('lastCmd').textContent,
      'Chưa gửi lệnh nào trong phiên này'
    );
  } finally {
    page.close();
  }
});

test('503 shows MQTT message', async () => {
  const page = adminPage({ status: 503, body: { message: 'mqtt down' } });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    assert.strictEqual(
      page.document.getElementById('controlMsg').textContent,
      'Mất kết nối MQTT, chưa gửi được lệnh.'
    );
  } finally {
    page.close();
  }
});

test('403 shows Cần quyền Admin', async () => {
  const page = adminPage({ status: 403, body: { message: 'x' } });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    assert.strictEqual(page.document.getElementById('controlMsg').textContent, 'Cần quyền Admin');
  } finally {
    page.close();
  }
});

test('400 shows server errors list or message', async () => {
  let page = adminPage({ status: 400, body: { message: 'Dữ liệu không hợp lệ', errors: ['Lỗi một', 'Lỗi hai'] } });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    const msg = page.document.getElementById('controlMsg');
    assert.match(msg.textContent, /Lỗi một/);
    assert.match(msg.textContent, /Lỗi hai/);
  } finally {
    page.close();
  }
  page = adminPage({ status: 400, body: { message: 'Chỉ message' } });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    assert.match(page.document.getElementById('controlMsg').textContent, /Chỉ message/);
  } finally {
    page.close();
  }
});

test('other status and network failure show generic message', async () => {
  const GENERIC = 'Không gửi được lệnh, thử lại sau';
  let page = adminPage({ status: 500, body: { message: 'boom' } });
  try {
    await page.flush();
    await page.window.RackDashboard.sendControl();
    assert.strictEqual(page.document.getElementById('controlMsg').textContent, GENERIC);
  } finally {
    page.close();
  }
  page = adminPage();
  try {
    await page.flush();
    page.window.fetch = async () => {
      throw new Error('network');
    };
    await page.window.RackDashboard.sendControl();
    assert.strictEqual(page.document.getElementById('controlMsg').textContent, GENERIC);
  } finally {
    page.close();
  }
});

test('button disabled while sending and re-enabled after', async () => {
  const page = adminPage();
  try {
    await page.flush();
    let release;
    page.window.fetch = () =>
      new Promise((resolve) => {
        release = () =>
          resolve({
            status: 200,
            ok: true,
            json: async () => ({ commands: { fan: 'OFF', alarm: 'OFF' }, cmd_id: 'z' }),
            text: async () => '{}',
          });
      });
    const btn = page.document.getElementById('sendCmd');
    const p = page.window.RackDashboard.sendControl();
    assert.strictEqual(btn.disabled, true);
    await page.flush();
    assert.strictEqual(btn.disabled, true);
    release();
    await p;
    assert.strictEqual(btn.disabled, false);
  } finally {
    page.close();
  }
});

function badge(page) {
  return page.document.getElementById('modeBadge');
}

test('mode badge shows Tự động / Thủ công from rules.mode', async () => {
  let page = loadPage({
    storage: userStorage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: { ...RULES, mode: 'auto' } } },
  });
  try {
    await page.flush();
    assert.strictEqual(badge(page).textContent, 'Chế độ: Tự động');
    assert.ok(badge(page).classList.contains('bg-info'));
    assert.ok(!badge(page).classList.contains('bg-warning'));
  } finally {
    page.close();
  }
  page = loadPage({
    storage: userStorage,
    fetchRoutes: { 'GET /api/rules': { status: 200, body: { ...RULES, mode: 'manual' } } },
  });
  try {
    await page.flush();
    assert.strictEqual(badge(page).textContent, 'Chế độ: Thủ công');
    assert.ok(badge(page).classList.contains('bg-warning'));
    assert.ok(!badge(page).classList.contains('bg-info'));
    assert.ok(!badge(page).classList.contains('bg-secondary'));
  } finally {
    page.close();
  }
});

test('mode badge is unknown when rules are unavailable', async () => {
  const page = loadPage({ storage: userStorage });
  try {
    await page.flush();
    assert.strictEqual(badge(page).textContent, 'Chế độ: chưa rõ');
    assert.ok(badge(page).classList.contains('bg-secondary'));
  } finally {
    page.close();
  }
});

test('mode badge updates after a successful saveRules', async () => {
  const page = adminPage(null, { ...RULES, mode: 'manual' }, {
    'PUT /api/rules': { status: 200, body: { ...RULES, mode: 'auto' } },
  });
  try {
    await page.flush();
    assert.strictEqual(badge(page).textContent, 'Chế độ: Thủ công');
    await page.window.RackDashboard.saveRules();
    assert.strictEqual(badge(page).textContent, 'Chế độ: Tự động');
    assert.ok(badge(page).classList.contains('bg-info'));
    assert.ok(!badge(page).classList.contains('bg-warning'));
  } finally {
    page.close();
  }
});

test('no relay state text before any response', async () => {
  for (const storage of [adminStorage, userStorage]) {
    const page = loadPage({
      storage,
      fetchRoutes: { 'GET /api/rules': { status: 200, body: RULES } },
    });
    try {
      await page.flush();
      assert.doesNotMatch(page.document.body.textContent, /Đang bật|Đang tắt|Quạt đang/);
    } finally {
      page.close();
    }
  }
});

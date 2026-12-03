import { test as base, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const { E2E_MQTT_URL } = require('./constants.cjs');

// Lỗi console duy nhất được bỏ qua mặc định: trình duyệt báo không mở được WebSocket tới broker giả
// (ws://127.0.0.1:9/mqtt, Chrome báo net::ERR_UNSAFE_PORT). Đây là cố ý: E2E không có broker MQTT thật.
export const MQTT_UNREACHABLE_CONSOLE = /^WebSocket connection to 'ws:\/\/127\.0\.0\.1:9\/mqtt' failed/;

export const RULES = {
  mode: 'auto',
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: true,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
};

export function deviceStatus(now = Date.now()) {
  return {
    status: 'online',
    telemetry_stale: false,
    sensor_error: null,
    last_telemetry_at: new Date(now - 5000).toISOString(),
    events: [
      { status: 'online', at: new Date(now - 60000).toISOString(), offline_duration_ms: 120000 },
      { status: 'offline', at: new Date(now - 180000).toISOString() },
    ],
  };
}

const RANGE_STEP_MS = { '1h': 10 * 60 * 1000, '24h': 4 * 60 * 60 * 1000, '7d': 24 * 60 * 60 * 1000 };

export function historyRows(range, now = Date.now()) {
  const step = RANGE_STEP_MS[range];
  return [5, 4, 3, 2, 1].map((k, i) => ({
    timestamp: new Date(now - k * step).toISOString(),
    temperature: 24 + i + 0.25,
    humidity: 55 + i,
    water_leak: false,
  }));
}

// Mock toàn bộ /api theo cách src/lib/*.js gọi. Request /api không khớp mock nào được ghi vào `unmocked`.
export async function mockApi(page, { role = 'admin', overrides = {} } = {}) {
  const calls = [];
  const unmocked = [];
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const key = req.method() + ' ' + url.pathname;
    calls.push({ key, search: url.search, auth: req.headers().authorization || null });
    if (overrides[key]) return overrides[key](route, url);
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    switch (key) {
      case 'POST /api/login':
        return json({ token: 'e2e-token-' + role, role });
      case 'GET /api/device/status':
        return json(deviceStatus());
      case 'GET /api/rules':
        return json(RULES);
      case 'GET /api/history':
        return json(historyRows(url.searchParams.get('range')));
      case 'GET /api/metrics/latency':
        return json({ range: url.searchParams.get('range') || '24h', count: 0, avg: null, p50: null, p95: null, max: null, lost: 0 });
      case 'GET /api/control/last':
        // Dạng rỗng: chưa gửi lệnh nào (LastCommandCard hiện "Chưa có lệnh nào được gửi").
        return json({ commands: null });
      default:
        unmocked.push(key);
        return json({ message: 'unmocked' }, 418);
    }
  });
  return { calls, unmocked };
}

// Đã đăng nhập sẵn (localStorage) trước khi app chạy.
export async function seedSession(page, role) {
  await page.addInitScript((r) => {
    if (!window.sessionStorage.getItem('e2e-seeded')) {
      window.localStorage.setItem('token', 'e2e-token-' + r);
      window.localStorage.setItem('role', r);
      window.sessionStorage.setItem('e2e-seeded', '1');
    }
  }, role);
}

export const test = base.extend({
  // Gom lỗi console + lỗi JS chưa bắt; cuối mỗi test khẳng định là rỗng (trừ mẫu được phép).
  consoleGuard: [
    async ({ page }, use) => {
      const allowed = [MQTT_UNREACHABLE_CONSOLE];
      const errors = [];
      const excluded = [];
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const text = msg.text();
        if (allowed.some((re) => re.test(text))) excluded.push(text);
        else errors.push('console.error: ' + text);
      });
      page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
      const guard = { allow: (re) => allowed.push(re), errors, excluded };
      await use(guard);
      expect(errors, 'unexpected console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

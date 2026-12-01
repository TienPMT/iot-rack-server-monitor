import { readFileSync } from 'node:fs';
import { test, expect, mockApi, seedSession, E2E_MQTT_URL } from './fixtures.js';
import { mockMqttBroker } from './mqttMock.js';

const TITLE = 'Giám sát Tủ Rack Server - Node 01';

async function noHorizontalScroll(page) {
  const m = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(m.scrollWidth, JSON.stringify(m)).toBeLessThanOrEqual(m.clientWidth);
}

test.describe('login', () => {
  test('login page renders and admin login reaches dashboard', async ({ page }) => {
    const api = await mockApi(page, { role: 'admin' });
    await page.goto('/');
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeVisible();

    await page.locator('#loginUsername').fill('admin');
    await page.locator('#loginPassword').fill('pw');
    await page.getByRole('button', { name: 'Đăng Nhập' }).click();

    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
    expect(await page.evaluate(() => [localStorage.getItem('token'), localStorage.getItem('role')])).toEqual([
      'e2e-token-admin',
      'admin',
    ]);
    // Sau login các API đều gửi Bearer token
    const statusCall = api.calls.find((c) => c.key === 'GET /api/device/status');
    expect(statusCall.auth).toBe('Bearer e2e-token-admin');
    expect(api.unmocked).toEqual([]);
  });

  test('wrong password shows server message and stays on login', async ({ page, consoleGuard }) => {
    consoleGuard.allow(/Failed to load resource: the server responded with a status of 401/);
    await mockApi(page, {
      overrides: {
        'POST /api/login': (route) =>
          route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Sai mật khẩu' }) }),
      },
    });
    await page.goto('/#/login');
    await page.locator('#loginUsername').fill('admin');
    await page.locator('#loginPassword').fill('bad');
    await page.getByRole('button', { name: 'Đăng Nhập' }).click();
    await expect(page.locator('#loginError')).toHaveText('Sai mật khẩu');
    await expect(page).toHaveURL(/#\/login$/);
  });

  test('expired token (401 from API) returns to login', async ({ page, consoleGuard }) => {
    consoleGuard.allow(/Failed to load resource: the server responded with a status of 401/);
    await seedSession(page, 'admin');
    await mockApi(page, {
      overrides: {
        'GET /api/device/status': (route) =>
          route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"Token hết hạn"}' }),
      },
    });
    await page.goto('/');
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });
});

test.describe('dashboard (admin)', () => {
  test.beforeEach(async ({ page }) => {
    await seedSession(page, 'admin');
  });

  test('header, device badge, mode badge, metric placeholders, events, admin cards', async ({ page, consoleGuard }) => {
    const api = await mockApi(page, { role: 'admin' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.locator('#deviceBadge')).toHaveText('Thiết bị trực tuyến');
    await expect(page.locator('#deviceBadge')).toHaveClass(/bg-success/);
    await expect(page.locator('#modeBadge')).toHaveText('Chế độ: Tự động');
    await expect(page.locator('#userRole')).toHaveText('Quản trị viên');

    // Không có broker: card giữ placeholder, app không crash, trạng thái MQTT báo lỗi/mất kết nối
    await expect(page.locator('#currentTemp')).toHaveText('-- °C');
    await expect(page.locator('#currentHum')).toHaveText('-- %');
    await expect(page.locator('#currentWater')).toHaveText('--');
    await expect(page.locator('#mqttStatus')).toHaveText(/Mất kết nối MQTT|Lỗi kết nối MQTT|Đang kết nối lại MQTT/, {
      timeout: 15000,
    });
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();

    await expect(page.locator('#rulesCard')).toBeVisible();
    await expect(page.locator('#fan_temp_threshold')).toHaveValue('30');
    await expect(page.locator('#controlCard')).toBeVisible();

    await expect(page.getByText('Lịch sử kết nối thiết bị')).toBeVisible();
    await expect(page.getByText('Trực tuyến trở lại sau')).toBeVisible();
    await expect(page.getByText('Mất kết nối', { exact: true })).toBeVisible();
    expect(api.unmocked).toEqual([]);
    expect(consoleGuard.excluded.length, 'MQTT connection failure was observed').toBeGreaterThan(0);
  });

  test('metric cards show values from MQTT telemetry (mocked WebSocket broker)', async ({ page }) => {
    await mockApi(page, { role: 'admin' });
    const broker = await mockMqttBroker(page, E2E_MQTT_URL, {
      topic: 'rack01/telemetry',
      messages: [{ temperature: 35.04, humidity: 62.36, water_leak: true }],
    });
    await page.goto('/');
    await expect(page.locator('#mqttStatus')).toHaveText('Đã kết nối MQTT');
    await expect(page.locator('#currentTemp')).toHaveText('35.0 °C');
    await expect(page.locator('#currentTemp')).toHaveClass(/text-warning/); // > ngưỡng quạt 30
    await expect(page.locator('#currentHum')).toHaveText('62.4 %');
    await expect(page.locator('#currentWater')).toHaveText('CẢNH BÁO RÒ NƯỚC');
    expect(broker.seen).toContain(1); // CONNECT
    expect(broker.seen).toContain(8); // SUBSCRIBE
  });

  test('history 1h/24h/7d buttons switch range and load data', async ({ page }) => {
    const api = await mockApi(page, { role: 'admin' });
    await page.goto('/');
    const csv = page.getByRole('button', { name: 'Xuất CSV' });
    await expect(csv).toBeDisabled();
    for (const [range, label] of [
      ['1h', '1 giờ'],
      ['24h', '24 giờ'],
      ['7d', '7 ngày'],
    ]) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await expect(page.locator(`button[data-range="${range}"]`)).toHaveClass(/active/);
      await expect(csv).toBeEnabled();
      expect(api.calls.some((c) => c.key === 'GET /api/history' && c.search === '?range=' + range)).toBe(true);
      await expect(page.locator('#historyMsg')).toHaveText('');
    }
    await page.getByRole('button', { name: 'Realtime', exact: true }).click();
    await expect(page.locator('button[data-range="realtime"]')).toHaveClass(/active/);
    await expect(csv).toBeDisabled();
    await expect(page.locator('#historyChart')).toBeVisible();
  });

  test('history 5xx shows toast and error message', async ({ page, consoleGuard }) => {
    consoleGuard.allow(/Failed to load resource: the server responded with a status of 500/);
    await mockApi(page, {
      overrides: {
        'GET /api/history': (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }),
      },
    });
    await page.goto('/');
    await page.getByRole('button', { name: '1 giờ', exact: true }).click();
    await expect(page.locator('#historyMsg')).toHaveText('Không tải được lịch sử');
    await expect(page.locator('.toast-container')).toContainText('Máy chủ gặp lỗi, thử lại sau');
  });

  test('CSV export triggers a download with BOM and header', async ({ page }) => {
    await mockApi(page, { role: 'admin' });
    await page.goto('/');
    await page.getByRole('button', { name: '1 giờ', exact: true }).click();
    const csv = page.getByRole('button', { name: 'Xuất CSV' });
    await expect(csv).toBeEnabled();
    const [download] = await Promise.all([page.waitForEvent('download'), csv.click()]);
    expect(download.suggestedFilename()).toMatch(/^rack01-history-1h-\d{8}-\d{4}\.csv$/);
    const text = readFileSync(await download.path(), 'utf8');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const lines = text.slice(1).split('\r\n');
    expect(lines[0]).toBe('timestamp,thoi_gian_vn,temperature,humidity,water_leak');
    expect(lines).toHaveLength(6);
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z,.+,24\.25,55,false$/);
  });

  test('dark mode toggle persists after reload', async ({ page }) => {
    await mockApi(page, { role: 'admin' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-bs-theme', 'light');
    await page.locator('#themeToggle').click();
    await expect(html).toHaveAttribute('data-bs-theme', 'dark');
    await expect(page.locator('#themeToggle')).toHaveText('Giao diện sáng');
    await expect(page.locator('#themeToggle')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

    await page.reload();
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(html).toHaveAttribute('data-bs-theme', 'dark');
    await expect(page.locator('#themeToggle')).toHaveText('Giao diện sáng');

    await page.locator('#themeToggle').click();
    await expect(html).toHaveAttribute('data-bs-theme', 'light');
  });
});

test.describe('dashboard (user)', () => {
  test('normal user does not see rules and control cards', async ({ page }) => {
    await seedSession(page, 'user');
    const api = await mockApi(page, { role: 'user' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.locator('#userRole')).toHaveText('Người dùng');
    await expect(page.locator('#deviceBadge')).toHaveText('Thiết bị trực tuyến');
    await expect(page.getByText('Biểu đồ Lịch sử')).toBeVisible();
    await expect(page.locator('#rulesCard')).toHaveCount(0);
    await expect(page.locator('#controlCard')).toHaveCount(0);
    expect(api.unmocked).toEqual([]);
  });
});

test.describe('375px viewport', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('login and dashboard have no horizontal scroll', async ({ page }) => {
    await mockApi(page, { role: 'admin' });
    await page.goto('/#/login');
    await expect(page.getByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeVisible();
    await noHorizontalScroll(page);

    await page.locator('#loginUsername').fill('admin');
    await page.locator('#loginPassword').fill('pw');
    await page.getByRole('button', { name: 'Đăng Nhập' }).click();
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.locator('#deviceBadge')).toHaveText('Thiết bị trực tuyến');
    await expect(page.locator('#rulesCard')).toBeVisible();
    await noHorizontalScroll(page);

    await page.getByRole('button', { name: '24 giờ', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Xuất CSV' })).toBeEnabled();
    await noHorizontalScroll(page);
  });
});

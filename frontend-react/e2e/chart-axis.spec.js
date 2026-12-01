import { test, expect, mockApi, seedSession, E2E_MQTT_URL } from './fixtures.js';
import { mockMqttBroker } from './mqttMock.js';

// Trục thời gian vẽ trên canvas nên chỉ kiểm được bằng cách bắt chữ mà Chart.js thật vẽ (fillText),
// không cần mở thêm gì trong mã chạy thật. Nhãn mốc giờ: HH:mm:ss (realtime/1h) hoặc "HH:mm dd/MM" (24h/7d).
const TIME_LABEL = /^(\d{2}:\d{2}:\d{2}|\d{2}:\d{2} \d{2}[/-]\d{2})$/.source;

async function hookCanvasText(page) {
  await page.addInitScript(() => {
    window.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      window.__drawn.push(String(text));
      return orig.call(this, text, ...rest);
    };
  });
}

// Các nhãn giờ khác nhau đã vẽ kể từ lần thứ `since` (đếm trước khi thao tác).
async function distinctTimeLabelsSince(page, since) {
  const all = await page.evaluate(([s, src]) => window.__drawn.slice(s).filter((t) => new RegExp(src).test(t)), [since, TIME_LABEL]);
  return [...new Set(all)];
}

test.describe('chart time axis (real Chart.js)', () => {
  test.beforeEach(async ({ page }) => {
    await seedSession(page, 'admin');
    await hookCanvasText(page);
  });

  test('one realtime point: tick labels are distinct real times near now, never 00:00:00', async ({ page }) => {
    await mockApi(page, { role: 'admin' });
    await mockMqttBroker(page, E2E_MQTT_URL, {
      topic: 'rack01/telemetry',
      messages: [{ temperature: 26.2, humidity: 60, water_leak: false }],
    });
    await page.goto('/');
    await expect(page.locator('#currentTemp')).toHaveText('26.2 °C');
    await expect(page.locator('#chartSpan')).toContainText('1 điểm');
    await page.waitForTimeout(800); // chờ lần vẽ sau animation
    const marker = await page.evaluate(() => window.__drawn.length);
    await page.waitForTimeout(300);
    const labels = await distinctTimeLabelsSince(page, Math.max(0, marker - 200));
    expect(labels.length, JSON.stringify(labels)).toBeGreaterThanOrEqual(4);
    expect(labels).not.toContain('00:00:00');
    // Mọi mốc nằm quanh giờ hiện tại (giờ Việt Nam): cửa sổ 60 s kết thúc ở điểm đo, biên đúng bằng khoảng dữ liệu
    const nowSec = await page.evaluate(() => {
      const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date());
      const g = (t) => Number(p.find((x) => x.type === t).value);
      return (g('hour') % 24) * 3600 + g('minute') * 60 + g('second');
    });
    for (const l of labels) {
      const [h, m, s] = l.split(':').map(Number);
      const diff = ((nowSec - (h * 3600 + m * 60 + s) + 86400 + 43200) % 86400) - 43200; // có dấu, > 0 là trong quá khứ
      expect(diff, l + ' vs now ' + nowSec).toBeLessThanOrEqual(90);
      expect(diff, l + ' vs now ' + nowSec).toBeGreaterThanOrEqual(-5);
    }
  });

  for (const range of ['1h', '24h']) {
    test(`${range} history with several rows shows real, distinct times`, async ({ page }) => {
      await mockApi(page, { role: 'admin' });
      await page.goto('/');
      await expect(page.locator('#historyChart')).toBeVisible();
      const since = await page.evaluate(() => window.__drawn.length);
      await page.getByRole('button', { name: range === '1h' ? '1 giờ' : '24 giờ', exact: true }).click();
      await expect(page.locator('#chartSpan')).toContainText('5 điểm');
      await page.waitForTimeout(800);
      const labels = await distinctTimeLabelsSince(page, since);
      expect(labels.length, JSON.stringify(labels)).toBeGreaterThanOrEqual(3);
      expect(labels).not.toContain('00:00:00');
    });
  }
});

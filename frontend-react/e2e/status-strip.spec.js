import { test, expect, mockApi, seedSession, E2E_MQTT_URL } from './fixtures.js';
import { mockMqttBroker } from './mqttMock.js';

test.describe('status strip on a phone (390px)', () => {
  test('values fit on one line, icon squares are hidden, tiles are equal height per row', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedSession(page, 'admin');
    await mockApi(page, { role: 'admin' });
    await mockMqttBroker(page, E2E_MQTT_URL, {
      topic: 'rack01/telemetry',
      messages: [{ temperature: 26.2, humidity: 60, water_leak: false }],
    });
    await page.goto('/');
    await expect(page.locator('#mqttStatus')).toHaveText('Đã kết nối MQTT');
    await expect(page.locator('#modeBadge')).toHaveText('Chế độ: Tự động');
    await expect(page.locator('.stat-icon').first()).toBeHidden();
    for (const id of ['deviceBadge', 'mqttStatus', 'modeBadge', 'lastSeen']) {
      const box = await page.locator('#' + id).boundingBox();
      expect(box.height, id + ' wraps onto several lines').toBeLessThan(24); // 14px chữ, một dòng
    }
    const tiles = await page.locator('.stat-tile').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(tiles[0]).toBe(tiles[1]);
    expect(tiles[2]).toBe(tiles[3]);
  });
});

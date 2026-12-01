import { describe, it, expect } from 'vitest';
import {
  alertsFor,
  seriesStats,
  relativeTime,
} from '../src/lib/insights.js';
import { deviceAlertState } from '../src/lib/deviceBadge.js';

const RULES = { fan_temp_threshold: 30, critical_temp_threshold: 40, humidity_alert_threshold: 80 };

describe('alertsFor', () => {
  it('no reading or normal values: no alerts', () => {
    expect(alertsFor(null, RULES)).toEqual([]);
    expect(alertsFor({ temperature: 25, humidity: 50, water_leak: false }, RULES)).toEqual([]);
  });

  it('water leak is critical even without rules', () => {
    const a = alertsFor({ temperature: 25, humidity: 50, water_leak: true }, null);
    expect(a).toEqual([{ level: 'critical', key: 'leak', text: 'Phát hiện rò nước trong tủ rack' }]);
  });

  it('temperature above critical threshold is critical, above fan threshold is a warning', () => {
    expect(alertsFor({ temperature: 41, humidity: 50, water_leak: false }, RULES)).toEqual([
      { level: 'critical', key: 'temp', text: 'Nhiệt độ 41.0 °C vượt ngưỡng nguy hiểm 40 °C' },
    ]);
    expect(alertsFor({ temperature: 31, humidity: 50, water_leak: false }, RULES)).toEqual([
      { level: 'warn', key: 'temp', text: 'Nhiệt độ 31.0 °C vượt ngưỡng bật quạt 30 °C' },
    ]);
  });

  it('humidity above alert threshold is a warning', () => {
    expect(alertsFor({ temperature: 25, humidity: 85, water_leak: false }, RULES)).toEqual([
      { level: 'warn', key: 'hum', text: 'Độ ẩm 85.0 % vượt ngưỡng cảnh báo 80 %' },
    ]);
  });

  it('thresholds are only checked when rules are loaded', () => {
    expect(alertsFor({ temperature: 90, humidity: 99, water_leak: false }, null)).toEqual([]);
  });

  it('sensor error is critical', () => {
    expect(alertsFor({ sensor_error: 'dht22', water_leak: false }, RULES)).toEqual([
      { level: 'critical', key: 'sensor', text: 'Lỗi cảm biến nhiệt độ/độ ẩm' },
    ]);
  });

  it('offline device is critical, even before any reading', () => {
    expect(alertsFor(null, RULES, { offline: true })).toEqual([
      { level: 'critical', key: 'offline', text: 'Thiết bị mất kết nối (offline)' },
    ]);
  });

  it('stale telemetry is critical and mentions the last time', () => {
    const a = alertsFor(null, RULES, { stale: true, lastTelemetryAt: '2026-11-30T03:00:00Z' });
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ level: 'critical', key: 'stale' });
    expect(a[0].text.startsWith('Mất dữ liệu từ thiết bị')).toBe(true);
    expect(alertsFor(null, RULES, { stale: true })[0].text).toBe('Mất dữ liệu từ thiết bị');
  });

  it('device alerts sort with the other critical ones, warnings stay last', () => {
    const a = alertsFor({ temperature: 31, humidity: 50, water_leak: true }, RULES, { offline: true });
    expect(a.map((x) => x.key)).toEqual(['offline', 'leak', 'temp']);
    expect(a.map((x) => x.level)).toEqual(['critical', 'critical', 'warn']);
  });

  it('a healthy device adds nothing', () => {
    expect(alertsFor(null, RULES, { offline: false, stale: false })).toEqual([]);
  });

  it('critical alerts come first', () => {
    const a = alertsFor({ temperature: 31, humidity: 85, water_leak: true }, RULES);
    expect(a.map((x) => x.key)).toEqual(['leak', 'temp', 'hum']);
  });
});

describe('deviceAlertState', () => {
  it('maps /api/device/status to offline/stale flags', () => {
    expect(deviceAlertState({ status: 'offline' })).toEqual({ offline: true, stale: false });
    expect(deviceAlertState({ status: 'online', telemetry_stale: true })).toEqual({ offline: false, stale: true });
    expect(deviceAlertState({ telemetry_stale: true })).toMatchObject({ stale: true });
    expect(deviceAlertState({ status: 'online' })).toEqual({ offline: false, stale: false });
    expect(deviceAlertState(null)).toEqual({ offline: false, stale: false });
  });

  it('carries last_telemetry_at for the stale text', () => {
    expect(deviceAlertState({ telemetry_stale: true, last_telemetry_at: '2026-11-30T03:00:00Z' })).toEqual({
      offline: false,
      stale: true,
      lastTelemetryAt: '2026-11-30T03:00:00Z',
    });
  });
});

describe('seriesStats', () => {
  it('min/max/avg of finite numbers, null when empty', () => {
    expect(seriesStats([])).toBeNull();
    expect(seriesStats([null, NaN])).toBeNull();
    expect(seriesStats([20, 30, 25, null])).toEqual({ min: 20, max: 30, avg: 25, count: 3 });
  });
});

describe('relativeTime', () => {
  const now = 1_000_000_000_000;
  it('formats seconds, minutes, hours, days in Vietnamese', () => {
    expect(relativeTime(now - 2000, now)).toBe('vừa xong');
    expect(relativeTime(now - 12_000, now)).toBe('12 giây trước');
    expect(relativeTime(now - 125_000, now)).toBe('2 phút trước');
    expect(relativeTime(now - 3 * 3600_000, now)).toBe('3 giờ trước');
    expect(relativeTime(now - 2 * 86400_000, now)).toBe('2 ngày trước');
  });
  it('empty for missing/invalid time, "vừa xong" for small clock skew', () => {
    expect(relativeTime(null, now)).toBe('');
    expect(relativeTime('abc', now)).toBe('');
    expect(relativeTime(now + 3000, now)).toBe('vừa xong');
    expect(relativeTime(new Date(now - 60_000).toISOString(), now)).toBe('1 phút trước');
  });
});

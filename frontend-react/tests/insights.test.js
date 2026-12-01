import { describe, it, expect } from 'vitest';
import {
  alertsFor,
  seriesStats,
  relativeTime,
  gaugePercent,
  sparkPath,
  pushRecent,
  RECENT_MAX,
} from '../src/lib/insights.js';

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

  it('thresholds are only checked when rules are loaded; sensor error is a warning', () => {
    expect(alertsFor({ temperature: 90, humidity: 99, water_leak: false }, null)).toEqual([]);
    expect(alertsFor({ sensor_error: 'dht22', water_leak: false }, RULES)).toEqual([
      { level: 'warn', key: 'sensor', text: 'Lỗi cảm biến nhiệt độ/độ ẩm' },
    ]);
  });

  it('critical alerts come first', () => {
    const a = alertsFor({ temperature: 31, humidity: 85, water_leak: true }, RULES);
    expect(a.map((x) => x.key)).toEqual(['leak', 'temp', 'hum']);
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

describe('gaugePercent', () => {
  it('clamps to 0..100', () => {
    expect(gaugePercent(30, 0, 60)).toBe(50);
    expect(gaugePercent(-5, 0, 60)).toBe(0);
    expect(gaugePercent(80, 0, 60)).toBe(100);
    expect(gaugePercent(NaN, 0, 60)).toBe(0);
  });
});

describe('sparkPath', () => {
  it('needs at least 2 points', () => {
    expect(sparkPath([], 100, 20)).toBe('');
    expect(sparkPath([5], 100, 20)).toBe('');
  });
  it('scales points to the box (higher value = smaller y)', () => {
    expect(sparkPath([0, 10], 100, 20)).toBe('M0.0,19.0 L100.0,1.0');
  });
  it('flat line sits in the middle', () => {
    expect(sparkPath([5, 5, 5], 100, 20)).toBe('M0.0,10.0 L50.0,10.0 L100.0,10.0');
  });
});

describe('pushRecent', () => {
  it('keeps only valid temperature/humidity readings and at most RECENT_MAX', () => {
    let list = [];
    list = pushRecent(list, { sensor_error: 'x', water_leak: false }, 1);
    expect(list).toEqual([]);
    for (let i = 0; i < RECENT_MAX + 5; i += 1) {
      list = pushRecent(list, { temperature: i, humidity: 50, water_leak: false }, i);
    }
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[list.length - 1]).toEqual({ at: RECENT_MAX + 4, temperature: RECENT_MAX + 4, humidity: 50 });
  });
});

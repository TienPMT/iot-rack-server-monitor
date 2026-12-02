import { describe, it, expect } from 'vitest';
import { formatOneDecimal, formatVnTime, formatVnDateTime, isFiniteNumber } from '../src/lib/format.js';
import { parseTelemetry, tempLevel, humidityLevel, LEVEL_CLASSES } from '../src/lib/telemetry.js';
import {
  DEVICE_BADGES,
  DEVICE_BADGE_UNKNOWN,
  pickDeviceBadge,
  isOfflineBadge,
} from '../src/lib/deviceBadge.js';

describe('format', () => {
  it('formatOneDecimal rounds to one decimal', () => {
    expect(formatOneDecimal(48.79999924)).toBe('48.8');
    expect(formatOneDecimal(30)).toBe('30.0');
  });

  it('formatVnTime uses Asia/Ho_Chi_Minh', () => {
    expect(formatVnTime('2026-11-17T00:00:00Z')).toContain('07:00');
  });

  it('formatVnDateTime has date and time in Vietnam zone', () => {
    const s = formatVnDateTime('2026-11-17T00:00:00Z');
    expect(s).toContain('07:00');
    expect(s).toContain('17');
  });

  it('invalid dates give empty string', () => {
    expect(formatVnTime('')).toBe('');
    expect(formatVnTime('garbage')).toBe('');
    expect(formatVnDateTime('')).toBe('');
    expect(formatVnDateTime('garbage')).toBe('');
  });

  it('isFiniteNumber only accepts finite numbers', () => {
    expect(isFiniteNumber(1)).toBe(true);
    expect(isFiniteNumber(NaN)).toBe(false);
    expect(isFiniteNumber(Infinity)).toBe(false);
    expect(isFiniteNumber('1')).toBe(false);
    expect(isFiniteNumber(null)).toBe(false);
  });
});

describe('parseTelemetry', () => {
  it('accepts a valid packet', () => {
    expect(parseTelemetry('{"temperature":1,"humidity":2,"water_leak":false}')).toEqual({
      temperature: 1,
      humidity: 2,
      water_leak: false,
    });
  });

  it('rejects invalid shapes', () => {
    expect(parseTelemetry('{"temperature":1,"humidity":2,"water_leak":"no"}')).toBeNull();
    expect(parseTelemetry('{"temperature":null,"humidity":2,"water_leak":false}')).toBeNull();
    expect(parseTelemetry('null')).toBeNull();
    expect(parseTelemetry('not json')).toBeNull();
  });

  it('returns a sensor-error result for a leak-only packet', () => {
    expect(parseTelemetry('{"sensor_error":"dht_timeout","water_leak":true}')).toEqual({
      sensor_error: 'dht_timeout',
      water_leak: true,
    });
    const parsed = parseTelemetry('{"water_leak":true,"sensor_error":"dht22"}');
    expect(parsed.temperature).toBeUndefined();
    expect(parseTelemetry('{"sensor_error":"dht22"}')).toBeNull();
    expect(parseTelemetry('{"water_leak":false,"sensor_error":""}')).toBeNull();
    expect(parseTelemetry('{"temperature":1,"humidity":2,"water_leak":false}').sensor_error).toBeUndefined();
  });
});

describe('levels', () => {
  const rules = { fan_temp_threshold: 30, critical_temp_threshold: 40, humidity_alert_threshold: 70 };

  it('tempLevel', () => {
    expect(tempLevel(30, rules)).toBe('normal');
    expect(tempLevel(30.1, rules)).toBe('warn');
    expect(tempLevel(40, rules)).toBe('warn');
    expect(tempLevel(40.1, rules)).toBe('critical');
    expect(tempLevel(99, null)).toBe('normal');
  });

  it('humidityLevel', () => {
    expect(humidityLevel(70, rules)).toBe('normal');
    expect(humidityLevel(70.1, rules)).toBe('critical');
    expect(humidityLevel(99, null)).toBe('normal');
  });

  it('LEVEL_CLASSES maps to bootstrap text classes', () => {
    expect(LEVEL_CLASSES).toEqual({ warn: 'text-warning', critical: 'text-danger' });
  });
});

describe('pickDeviceBadge', () => {
  it('null gives unknown badge', () => {
    expect(pickDeviceBadge(null)).toEqual({ text: 'Chưa rõ trạng thái', cls: 'bg-secondary' });
    expect(pickDeviceBadge(null)).toBe(DEVICE_BADGE_UNKNOWN);
  });

  it('maps plain status', () => {
    expect(pickDeviceBadge({ status: 'online' })).toEqual({ text: 'Thiết bị trực tuyến', cls: 'bg-success' });
    expect(pickDeviceBadge({ status: 'offline' })).toEqual({ text: 'Thiết bị mất kết nối', cls: 'bg-danger' });
    expect(pickDeviceBadge({ status: 'unknown' })).toEqual({ text: 'Chưa rõ trạng thái', cls: 'bg-secondary' });
  });

  it('stale shows Mất dữ liệu with last time', () => {
    const b = pickDeviceBadge({
      status: 'online',
      telemetry_stale: true,
      last_telemetry_at: '2026-11-17T00:00:00Z',
    });
    expect(b.text.startsWith('Mất dữ liệu (lần cuối ')).toBe(true);
    expect(b.text).toContain('07:00');
    expect(b.cls).toBe('bg-warning');
  });

  it('stale without last_telemetry_at is just Mất dữ liệu', () => {
    expect(pickDeviceBadge({ status: 'online', telemetry_stale: true })).toEqual({
      text: 'Mất dữ liệu',
      cls: 'bg-warning',
    });
  });

  it('sensor_error shows Lỗi cảm biến', () => {
    expect(pickDeviceBadge({ status: 'online', sensor_error: 'x' })).toEqual({
      text: 'Lỗi cảm biến',
      cls: 'bg-warning',
    });
  });

  it('priority: offline > stale > sensor_error > status', () => {
    expect(pickDeviceBadge({ status: 'online', telemetry_stale: true, sensor_error: 'x' }).text).toBe('Mất dữ liệu');
    expect(pickDeviceBadge({ status: 'offline', telemetry_stale: true, sensor_error: 'x' }).text).toBe(
      'Thiết bị mất kết nối'
    );
  });

  it('old response without new fields stays online', () => {
    expect(pickDeviceBadge({ status: 'online' })).toBe(DEVICE_BADGES.online);
  });

  it('isOfflineBadge only matches the offline badge', () => {
    expect(isOfflineBadge(pickDeviceBadge({ status: 'offline' }))).toBe(true);
    expect(isOfflineBadge(pickDeviceBadge({ status: 'online' }))).toBe(false);
    expect(isOfflineBadge(pickDeviceBadge(null))).toBe(false);
  });
});

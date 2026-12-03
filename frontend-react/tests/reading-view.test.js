import { describe, it, expect } from 'vitest';
import { readingView } from '../src/lib/telemetry.js';

const RULES = { fan_temp_threshold: 30, critical_temp_threshold: 40, humidity_alert_threshold: 80 };

describe('readingView', () => {
  it('shows placeholders and idle levels before the first reading', () => {
    expect(readingView(null, RULES)).toEqual({
      tempText: '-- °C',
      tempCls: '',
      tLevel: 'idle',
      humText: '-- %',
      humCls: '',
      hLevel: 'idle',
      waterText: '--',
      waterCls: 'text-muted',
      wLevel: 'idle',
    });
  });

  it('formats a normal reading with no colour class', () => {
    const v = readingView({ temperature: 25, humidity: 50, water_leak: false }, RULES);
    expect(v).toMatchObject({
      tempText: '25.0 °C',
      tempCls: '',
      tLevel: 'normal',
      humText: '50.0 %',
      humCls: '',
      hLevel: 'normal',
      waterText: 'An toàn',
      waterCls: 'text-success',
      wLevel: 'normal',
    });
  });

  it('marks temperature warn above the fan threshold and critical above the critical one', () => {
    const warn = readingView({ temperature: 35, humidity: 50, water_leak: false }, RULES);
    expect(warn).toMatchObject({ tLevel: 'warn', tempCls: 'text-warning' });
    const crit = readingView({ temperature: 45, humidity: 50, water_leak: false }, RULES);
    expect(crit).toMatchObject({ tLevel: 'critical', tempCls: 'text-danger' });
  });

  it('marks humidity critical above the alert threshold', () => {
    const v = readingView({ temperature: 25, humidity: 85, water_leak: false }, RULES);
    expect(v).toMatchObject({ hLevel: 'critical', humCls: 'text-danger', humText: '85.0 %' });
  });

  it('shows the leak warning as critical', () => {
    const v = readingView({ temperature: 25, humidity: 50, water_leak: true }, RULES);
    expect(v).toMatchObject({ waterText: 'CẢNH BÁO RÒ NƯỚC', waterCls: 'alert-text', wLevel: 'critical' });
  });

  it('shows the sensor error text and warn level, keeping the leak state', () => {
    const v = readingView({ sensor_error: 'dht', water_leak: true }, RULES);
    expect(v).toMatchObject({
      tempText: 'Lỗi cảm biến',
      humText: 'Lỗi cảm biến',
      tLevel: 'warn',
      hLevel: 'warn',
      tempCls: '',
      humCls: '',
      wLevel: 'critical',
    });
  });
});

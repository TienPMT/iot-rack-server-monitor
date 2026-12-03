import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import LiveStrip from '../src/components/LiveStrip.jsx';
import { DEVICE_BADGES } from '../src/lib/deviceBadge.js';
import { MODE_BADGES } from '../src/lib/rules.js';

const RULES = { fan_temp_threshold: 30, critical_temp_threshold: 40, humidity_alert_threshold: 80 };
const base = { reading: null, rules: RULES, badge: DEVICE_BADGES.online, modeInfo: MODE_BADGES.auto };
const byId = (id) => document.getElementById(id);
const dotOf = (id) => byId(id).closest('.status-chip').querySelector('.status-dot');

describe('LiveStrip', () => {
  it('shows placeholders and a waiting note before the first reading', () => {
    render(<LiveStrip {...base} />);
    expect(byId('liveTemp')).toHaveTextContent('-- °C');
    expect(byId('liveHum')).toHaveTextContent('-- %');
    expect(byId('liveWater')).toHaveTextContent('--');
    expect(byId('liveUpdatedAt')).toHaveTextContent('Đang chờ số đo đầu tiên...');
    expect(dotOf('liveTemp')).toHaveClass('dot-idle');
  });

  it('shows values coloured by threshold level', () => {
    render(<LiveStrip {...base} reading={{ temperature: 45, humidity: 85, water_leak: false, at: Date.now() }} />);
    expect(byId('liveTemp')).toHaveTextContent('45.0 °C');
    expect(byId('liveTemp')).toHaveClass('text-danger');
    expect(dotOf('liveTemp')).toHaveClass('dot-crit');
    expect(byId('liveHum')).toHaveTextContent('85.0 %');
    expect(byId('liveHum')).toHaveClass('text-danger');
    expect(byId('liveWater')).toHaveTextContent('An toàn');
    expect(byId('liveWater')).toHaveClass('text-success');
    expect(dotOf('liveWater')).toHaveClass('dot-ok');
    expect(byId('liveUpdatedAt')).toHaveTextContent('Cập nhật lúc');
  });

  it('shows warn colour between the fan and critical thresholds', () => {
    render(<LiveStrip {...base} reading={{ temperature: 35, humidity: 50, water_leak: false, at: Date.now() }} />);
    expect(byId('liveTemp')).toHaveClass('text-warning');
    expect(dotOf('liveTemp')).toHaveClass('dot-warn');
  });

  it('shows the leak alert', () => {
    render(<LiveStrip {...base} reading={{ temperature: 25, humidity: 50, water_leak: true, at: Date.now() }} />);
    expect(byId('liveWater')).toHaveTextContent('CẢNH BÁO RÒ NƯỚC');
    expect(byId('liveWater')).toHaveClass('alert-text');
    expect(dotOf('liveWater')).toHaveClass('dot-crit');
  });

  it('device and mode tiles take their class and dot from the badge props', () => {
    const { rerender } = render(<LiveStrip {...base} />);
    expect(byId('liveDevice')).toHaveTextContent('Thiết bị trực tuyến');
    expect(byId('liveDevice')).toHaveClass('bg-success');
    expect(dotOf('liveDevice')).toHaveClass('dot-ok');
    expect(byId('liveMode')).toHaveTextContent('Chế độ: Tự động');
    expect(byId('liveMode')).toHaveClass('bg-info');
    rerender(<LiveStrip {...base} badge={DEVICE_BADGES.offline} modeInfo={MODE_BADGES.manual} />);
    expect(byId('liveDevice')).toHaveClass('bg-danger');
    expect(dotOf('liveDevice')).toHaveClass('dot-crit');
    expect(byId('liveMode')).toHaveClass('bg-warning');
    expect(dotOf('liveMode')).toHaveClass('dot-warn');
  });

  it('has five col-6 tiles in a row inside #liveSection', () => {
    render(<LiveStrip {...base} />);
    const section = byId('liveSection');
    expect(section.tagName).toBe('SECTION');
    const strip = byId('liveStrip');
    expect(section).toContainElement(strip);
    expect(strip).toHaveClass('row', 'g-2', 'mb-3');
    expect(byId('liveUpdatedAt')).toHaveClass('metrics-updated', 'small', 'text-muted', 'mb-2');
    expect(Array.from(strip.children).map((c) => c.className)).toEqual(Array(5).fill('col-6 col-md-4 col-xl'));
    for (const tile of strip.querySelectorAll('.stat-tile')) {
      expect(tile.querySelector(':scope > .stat-icon')).not.toBeNull();
      expect(tile.querySelector(':scope > .stat-body > .stat-sub')).not.toBeNull();
    }
  });
});

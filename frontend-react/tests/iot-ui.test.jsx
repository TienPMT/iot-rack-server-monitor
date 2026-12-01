import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { chartState } from './helpers/chartMock.jsx';

const TOPIC = 'rack01/telemetry';
const RULES = {
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: true,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'auto',
};
const byId = (id) => document.getElementById(id);

function setup({ role = 'user', routes = {} } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch({ 'GET /api/rules': { status: 200, body: RULES }, ...routes });
  return renderApp({ storage: { token: 't', role } });
}

function live(payload) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
  });
}
const reading = (t, h, leak = false) => live({ temperature: t, humidity: h, water_leak: leak });

describe('status bar', () => {
  it('shows MQTT state with a coloured dot', () => {
    setup();
    act(() => mqttMock.clients[0].emit('connect'));
    const chip = byId('mqttStatus').closest('.status-chip');
    expect(chip.querySelector('.status-dot')).toHaveClass('dot-ok');
    act(() => mqttMock.clients[0].emit('offline'));
    expect(chip.querySelector('.status-dot')).toHaveClass('dot-crit');
  });

  it('last update is empty until the first reading, then relative time that ticks', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-11-30T03:00:00Z'));
    setup();
    expect(byId('lastSeen')).toHaveTextContent('Chưa có số liệu');
    reading(25, 50);
    expect(byId('lastSeen')).toHaveTextContent('vừa xong');
    act(() => {
      vi.setSystemTime(new Date('2026-11-30T03:00:19Z')); // advanceTimersByTime cũng đẩy Date thêm 1 s
      vi.advanceTimersByTime(1000);
    });
    expect(byId('lastSeen')).toHaveTextContent('20 giây trước');
  });

  it('falls back to last_telemetry_at from /api/device/status before any MQTT reading', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T03:05:00Z'));
    setup({
      routes: {
        'GET /api/device/status': {
          status: 200,
          body: { status: 'online', last_telemetry_at: '2026-11-30T03:00:00Z', events: [] },
        },
      },
    });
    await waitFor(() => expect(byId('lastSeen')).toHaveTextContent('5 phút trước'));
  });
});

describe('metric cards', () => {
  it('gauge rings show the value level and threshold colour', async () => {
    setup();
    await waitFor(() => expect(byId('tempRing')).toBeInTheDocument());
    reading(45, 50);
    await waitFor(() => expect(byId('tempRing')).toHaveClass('ring-critical'));
    expect(byId('tempRing')).toHaveAttribute('aria-label', 'Nhiệt độ 45.0 °C');
    expect(byId('humRing')).toHaveClass('ring-normal');
    reading(31, 90);
    expect(byId('tempRing')).toHaveClass('ring-warn');
    expect(byId('humRing')).toHaveClass('ring-critical');
  });

  it('cards show the configured thresholds once rules are loaded', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toHaveTextContent('Quạt > 30 °C · Nguy hiểm > 40 °C'));
    expect(byId('humThresholds')).toHaveTextContent('Cảnh báo > 80 %');
  });

  it('sparkline appears after two realtime readings and ignores sensor errors', () => {
    setup();
    expect(byId('sparkTemp')).toBeNull();
    reading(25, 50);
    live({ sensor_error: 'dht22', water_leak: false });
    expect(byId('sparkTemp')).toBeNull();
    reading(26, 52);
    expect(byId('sparkTemp').querySelector('path').getAttribute('d')).toMatch(/^M0\.0,/);
    expect(byId('sparkHum')).not.toBeNull();
  });
});

describe('alert banner', () => {
  it('hidden while everything is normal', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    reading(25, 50);
    expect(byId('alertBanner')).toBeNull();
  });

  it('water leak shows a critical banner', () => {
    setup();
    reading(25, 50, true);
    const banner = byId('alertBanner');
    expect(banner).toHaveClass('alert-danger');
    expect(banner).toHaveTextContent('Phát hiện rò nước trong tủ rack');
  });

  it('threshold exceeded shows a warning banner listing each problem', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    reading(31, 85);
    const banner = byId('alertBanner');
    expect(banner).toHaveClass('alert-warning');
    const items = within(banner).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([
      'Nhiệt độ 31.0 °C vượt ngưỡng bật quạt 30 °C',
      'Độ ẩm 85.0 % vượt ngưỡng cảnh báo 80 %',
    ]);
    reading(25, 50);
    expect(byId('alertBanner')).toBeNull();
  });
});

describe('history stats and fullscreen', () => {
  const rows = [
    { temperature: 20, humidity: 40, water_leak: false, timestamp: '2026-11-30T00:00:00Z' },
    { temperature: 30, humidity: 60, water_leak: false, timestamp: '2026-11-30T00:10:00Z' },
    { temperature: 25, humidity: 50, water_leak: false, timestamp: '2026-11-30T00:20:00Z' },
  ];

  it('min/max/avg for the selected history range', async () => {
    setup({ routes: { 'GET /api/history?range=24h': { status: 200, body: rows } } });
    expect(byId('historyStats')).toBeNull();
    await act(async () => {
      fireEvent.click(document.querySelector('button[data-range="24h"]'));
    });
    await waitFor(() => expect(byId('historyStats')).not.toBeNull());
    const stats = byId('historyStats');
    expect(stats).toHaveTextContent('Nhiệt độ: thấp nhất 20.0 °C · cao nhất 30.0 °C · trung bình 25.0 °C');
    expect(stats).toHaveTextContent('Độ ẩm: thấp nhất 40.0 % · cao nhất 60.0 % · trung bình 50.0 %');
    expect(stats).toHaveTextContent('3 điểm');
  });

  it('realtime stats come from the live buffer', () => {
    setup();
    reading(22, 44);
    reading(24, 46);
    expect(byId('historyStats')).toHaveTextContent('trung bình 23.0 °C');
  });

  it('fullscreen toggle enlarges the chart panel and Esc leaves it', () => {
    setup();
    const btn = screen.getByRole('button', { name: /Toàn màn hình/ });
    const panel = byId('historyPanel');
    expect(panel).not.toHaveClass('chart-fullscreen');
    fireEvent.click(btn);
    expect(panel).toHaveClass('chart-fullscreen');
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(chartState.props).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(panel).not.toHaveClass('chart-fullscreen');
    expect(btn).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('admin layout', () => {
  it('rules, control and events panels are all present for admin', async () => {
    setup({
      role: 'admin',
      routes: { 'GET /api/device/status': { status: 200, body: { status: 'online', events: [] } } },
    });
    await waitFor(() => expect(byId('rulesCard')).toBeInTheDocument());
    expect(byId('controlCard')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Chưa có sự kiện')).toBeInTheDocument());
    expect(byId('adminPanels')).toContainElement(byId('rulesCard'));
    expect(byId('adminPanels')).toContainElement(byId('controlCard'));
  });

  it('user does not see the admin panels', () => {
    setup();
    expect(byId('adminPanels')).toBeNull();
    expect(byId('rulesCard')).toBeNull();
  });
});

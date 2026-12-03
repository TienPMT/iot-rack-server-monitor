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

function setup({ role = 'user', routes = {}, hash = '#/' } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch({ 'GET /api/rules': { status: 200, body: RULES }, ...routes });
  return renderApp({ storage: { token: 't', role }, hash });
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
  it('metric boards carry the threshold level of the reading', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    reading(45, 50);
    expect(byId('tempBoard')).toHaveClass('level-critical');
    expect(byId('humBoard')).toHaveClass('level-normal');
    reading(31, 90);
    expect(byId('tempBoard')).toHaveClass('level-warn');
    expect(byId('humBoard')).toHaveClass('level-critical');
    reading(25, 50, true);
    expect(byId('leakBoard')).toHaveClass('level-critical');
  });

  it('cards show the configured thresholds once rules are loaded', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toHaveTextContent('Quạt > 30 °C · Nguy hiểm > 40 °C'));
    expect(byId('humThresholds')).toHaveTextContent('Cảnh báo > 80 %');
  });

  it('no gauge rings or sparklines stand in for the readings', () => {
    setup();
    reading(25, 50);
    reading(26, 52);
    expect(document.querySelector('.gauge-ring, .sparkline')).toBeNull();
  });
});

describe('event board', () => {
  it('posts a threshold alert once, when it starts', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    reading(31, 50);
    reading(32, 50);
    const board = byId('eventBoard');
    const hits = within(board).getAllByText(/vượt ngưỡng bật quạt 30 °C/);
    expect(hits).toHaveLength(1);
    expect(hits[0].closest('tr').querySelector('.board-status')).toHaveTextContent('Cảnh báo');
  });

  it('a water leak is posted as danger', () => {
    setup();
    reading(25, 50, true);
    const row = within(byId('eventBoard')).getByText('Phát hiện rò nước trong tủ rack').closest('tr');
    expect(row.querySelector('.board-status')).toHaveClass('tone-crit');
  });

  it('a server-confirmed manual command is posted with its cmd_id', async () => {
    setup({
      role: 'admin',
      hash: '#/control',
      routes: {
        'POST /api/control': { status: 200, body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'c42' } },
      },
    });
    await waitFor(() => expect(byId('controlCard')).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(byId('sendCmd'));
    });
    await waitFor(() => expect(byId('lastCmd')).toHaveTextContent('c42'));
    fireEvent.click(screen.getByRole('link', { name: 'Tổng quan' }));
    await waitFor(() => expect(byId('eventBoard')).toHaveTextContent('Lệnh tay: quạt BẬT, còi TẮT · cmd_id c42'));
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
  it('admin overview has no rules, control or latency panels', async () => {
    setup({
      role: 'admin',
      routes: { 'GET /api/device/status': { status: 200, body: { status: 'online', events: [] } } },
    });
    await waitFor(() => expect(screen.getByText('Chưa có sự kiện')).toBeInTheDocument());
    for (const id of ['adminPanels', 'rulesCard', 'controlCard', 'latencyCard']) expect(byId(id), id).toBeNull();
    expect(byId('lastCommandCard')).toBeInTheDocument();
  });

  it('admin control tab has the rules and control panels but no event board', async () => {
    setup({ role: 'admin', hash: '#/control' });
    await waitFor(() => expect(byId('rulesCard')).toBeInTheDocument());
    expect(byId('controlPanels')).toContainElement(byId('rulesCard'));
    expect(byId('controlPanels')).toContainElement(byId('controlCard'));
    expect(byId('eventBoard')).toBeNull();
  });

  it('user does not see the admin panels', () => {
    setup();
    expect(byId('adminPanels')).toBeNull();
    expect(byId('rulesCard')).toBeNull();
  });
});

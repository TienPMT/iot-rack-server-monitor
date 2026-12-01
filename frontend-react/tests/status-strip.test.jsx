import { describe, it, expect } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import StatusStrip from '../src/components/StatusStrip.jsx';
import { DEVICE_BADGES, DEVICE_BADGE_UNKNOWN } from '../src/lib/deviceBadge.js';
import { MODE_BADGES } from '../src/lib/rules.js';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';

const base = {
  badge: DEVICE_BADGES.online,
  modeInfo: MODE_BADGES.auto,
  mqttStatus: 'Đã kết nối MQTT',
  lastSeenAt: null,
};
const byId = (id) => document.getElementById(id);

describe('StatusStrip', () => {
  it('renders the four tiles with their labels in a row g-3 / col-6 col-lg-3 grid', () => {
    const { container } = render(<StatusStrip {...base} />);
    const strip = container.firstElementChild;
    expect(strip).toHaveAttribute('id', 'statusStrip');
    expect(strip).toHaveClass('row', 'g-3');
    expect(Array.from(strip.children).map((c) => c.className)).toEqual(Array(4).fill('col-6 col-lg-3'));
    for (const label of ['Thiết bị', 'MQTT', 'Chế độ', 'Lần cuối nhận']) {
      expect(within(strip).getByText(label)).toHaveClass('stat-label');
    }
  });

  it('keeps ids and badge classes on the value elements', () => {
    render(<StatusStrip {...base} />);
    expect(byId('deviceBadge')).toHaveTextContent('Thiết bị trực tuyến');
    expect(byId('deviceBadge')).toHaveClass('bg-success');
    expect(byId('modeBadge')).toHaveTextContent('Chế độ: Tự động');
    expect(byId('modeBadge')).toHaveClass('bg-info');
    expect(byId('mqttStatus')).toHaveTextContent('Đã kết nối MQTT');
    expect(byId('lastSeen')).toHaveTextContent('Chưa có số liệu');
  });

  it('shows the ESP32 topic as muted text under the device value', () => {
    render(<StatusStrip {...base} />);
    const sub = screen.getByText('ESP32 · rack01/telemetry');
    expect(sub).toHaveClass('stat-sub');
    expect(byId('deviceBadge').closest('.stat-tile')).toContainElement(sub);
  });

  it('every value has an 8px status dot coloured by its state', () => {
    const { rerender } = render(<StatusStrip {...base} />);
    const dotOf = (id) => byId(id).closest('.status-chip').querySelector('.status-dot');
    expect(dotOf('deviceBadge')).toHaveClass('dot-ok');
    expect(dotOf('mqttStatus')).toHaveClass('dot-ok');
    expect(dotOf('modeBadge')).toHaveClass('dot-ok');
    expect(dotOf('lastSeen')).toHaveClass('dot-idle');
    rerender(
      <StatusStrip
        {...base}
        badge={DEVICE_BADGES.offline}
        modeInfo={MODE_BADGES.manual}
        mqttStatus="Đang kết nối lại MQTT"
      />
    );
    expect(dotOf('deviceBadge')).toHaveClass('dot-crit');
    expect(dotOf('modeBadge')).toHaveClass('dot-warn');
    expect(dotOf('mqttStatus')).toHaveClass('dot-warn');
    rerender(<StatusStrip {...base} badge={DEVICE_BADGE_UNKNOWN} mqttStatus="" />);
    expect(dotOf('deviceBadge')).toHaveClass('dot-idle');
    expect(dotOf('mqttStatus')).toHaveClass('dot-idle');
    for (const d of document.querySelectorAll('.status-dot')) expect(d).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('dashboard layout', () => {
  function setup(role = 'admin') {
    window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: 'rack01/telemetry' };
    installFetch();
    return renderApp({ storage: { token: 't', role } });
  }

  it('header (56px bar with mark + h1 left, actions right) no longer carries the status badges', async () => {
    setup();
    const header = document.querySelector('header.app-header');
    expect(header).not.toBeNull();
    expect(within(header).getByRole('heading', { level: 1, name: 'Giám sát Tủ Rack Server - Node 01' })).toBeInTheDocument();
    expect(header.querySelector('.app-mark .bi-hdd-rack')).not.toBeNull();
    for (const id of ['themeToggle', 'logoutBtn', 'userRole']) expect(header.querySelector('#' + id)).not.toBeNull();
    for (const id of ['deviceBadge', 'modeBadge', 'mqttStatus', 'lastSeen']) expect(header.querySelector('#' + id)).toBeNull();
    await waitFor(() => expect(byId('statusStrip')).not.toBeNull());
  });

  it('header buttons are compact ghost buttons with the label in a hideable span', () => {
    setup();
    for (const id of ['themeToggle', 'logoutBtn']) {
      const b = byId(id);
      expect(b).toHaveClass('btn', 'btn-sm', 'btn-ghost');
      expect(b.querySelector('.bi')).toHaveAttribute('aria-hidden', 'true');
      expect(b.querySelector('.btn-label')).not.toBeNull();
    }
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBe(byId('logoutBtn'));
  });

  it('strip sits in the container below the header; right column is plain flow, events then latency', async () => {
    setup();
    const main = document.querySelector('main.container-xl');
    expect(main.firstElementChild).toBe(byId('statusStrip'));
    const left = byId('historyPanel').closest('.col-xl-8');
    const right = byId('eventBoard').closest('.col-xl-4');
    expect(left).toContainElement(byId('tempBoard'));
    expect(left).toContainElement(byId('staleNote'));
    expect(Array.from(right.children).map((c) => c.id)).toEqual(['eventBoard', 'latencyCard']);
    expect(byId('eventBoard').style.position).toBe('');
    expect(byId('eventBoard')).not.toHaveClass('position-sticky', 'sticky-top');
    await waitFor(() => expect(byId('adminPanels')).not.toBeNull());
  });

  it('live MQTT state still reaches the strip', () => {
    setup();
    act(() => mqttMock.clients[0].emit('connect'));
    expect(byId('mqttStatus')).toHaveTextContent('Đã kết nối MQTT');
  });
});

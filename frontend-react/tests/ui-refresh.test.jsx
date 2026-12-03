import { describe, it, expect } from 'vitest';
import { act, fireEvent, within, waitFor } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';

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

function setup({ role = 'admin', hash } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch({ 'GET /api/rules': { status: 200, body: RULES } });
  return renderApp({ storage: role ? { token: 't', role } : {}, hash });
}
function reading(t, h, leak = false) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify({ temperature: t, humidity: h, water_leak: leak })));
  });
}

describe('panel-head pattern', () => {
  it('every overview panel has a .panel-head with an h2.panel-title', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).not.toBeNull());
    for (const id of ['tempBoard', 'humBoard', 'leakBoard', 'eventBoard', 'historyPanel', 'lastCommandCard']) {
      const head = byId(id).querySelector(':scope > .panel-head');
      expect(head, id).not.toBeNull();
      expect(head.querySelector('h2.panel-title'), id).not.toBeNull();
      expect(byId(id)).toHaveClass('card');
    }
  });

  it('every control tab panel has a .panel-head with an h2.panel-title', async () => {
    setup({ hash: '#/control' });
    await waitFor(() => expect(byId('rulesCard')).not.toBeNull());
    for (const id of ['rulesCard', 'controlCard', 'lastCommandCard', 'latencyCard']) {
      const head = byId(id).querySelector(':scope > .panel-head');
      expect(head, id).not.toBeNull();
      expect(head.querySelector('h2.panel-title'), id).not.toBeNull();
      expect(byId(id)).toHaveClass('card');
    }
  });
});

describe('stat panels', () => {
  it('a warn / critical panel carries its level class on the whole card; values stay on the level classes', async () => {
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    reading(31, 50);
    expect(byId('tempBoard')).toHaveClass('card', 'metric-board', 'level-warn');
    expect(byId('currentTemp')).toHaveClass('metric-value', 'text-warning');
    reading(45, 85, true);
    expect(byId('tempBoard')).toHaveClass('level-critical');
    expect(byId('currentTemp')).toHaveClass('text-danger');
    expect(byId('currentWater')).toHaveClass('alert-text');
  });

  it('titles are Nhiệt độ / Độ ẩm / Rò nước with an icon', () => {
    setup();
    for (const [id, title] of [['tempBoard', 'Nhiệt độ'], ['humBoard', 'Độ ẩm'], ['leakBoard', 'Rò nước']]) {
      const head = byId(id).querySelector('.panel-head');
      expect(head.querySelector('h2')).toHaveTextContent(title);
      expect(head.querySelector('.bi')).toHaveAttribute('aria-hidden', 'true');
    }
  });
});

describe('metrics updated caption', () => {
  it('is a small muted caption with a refresh icon, not a heading', () => {
    setup();
    const el = byId('metricsUpdatedAt');
    expect(el).toHaveClass('metrics-updated', 'small', 'text-muted', 'mb-2');
    expect(el.querySelector('.bi-arrow-repeat')).toHaveAttribute('aria-hidden', 'true');
    reading(25, 50);
    expect(el).toHaveTextContent(/^Cập nhật lúc \d\d:\d\d$/);
  });
});

describe('event board', () => {
  it('is a light panel titled Bảng sự kiện with a compact table and pill statuses', () => {
    setup();
    reading(25, 50, true);
    const board = byId('eventBoard');
    expect(board).toHaveClass('card');
    expect(within(board).getByRole('heading', { name: 'Bảng sự kiện' })).toHaveClass('panel-title');
    expect(board.querySelector('table')).toHaveClass('table', 'event-table');
    const cell = board.querySelector('td.board-status');
    expect(cell).toHaveClass('tone-crit');
    expect(cell.querySelector('.status-pill')).not.toBeNull();
  });
});

describe('range buttons', () => {
  it('are a segmented control (btn-group), active one marked', () => {
    setup();
    const group = document.querySelector('[data-range="realtime"]').closest('.btn-group');
    expect(group).toHaveClass('btn-group-sm', 'segmented');
    expect(group).toHaveAttribute('role', 'group');
    expect(document.querySelector('[data-range="realtime"]')).toHaveClass('active');
    fireEvent.click(document.querySelector('[data-range="1h"]'));
    expect(document.querySelector('[data-range="1h"]')).toHaveClass('active');
  });
});

describe('alert banner', () => {
  it('keeps role=alert, carries a leading icon, a title and the list', () => {
    setup();
    reading(25, 50, true);
    const banner = byId('alertBanner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(banner).toHaveClass('rack-alert', 'alert-danger');
    expect(banner.querySelector(':scope > .bi')).toHaveAttribute('aria-hidden', 'true');
    expect(banner.querySelector('.alert-title')).toHaveTextContent('Cảnh báo nguy hiểm');
    expect(within(banner).getAllByRole('listitem')).toHaveLength(1);
  });
});

describe('login page', () => {
  it('uses the new header block (mark + title) inside a 400px panel, texts unchanged', () => {
    setup({ role: null, hash: '#/login' });
    const card = byId('loginBox');
    expect(card).toHaveClass('auth-card');
    expect(card.querySelector('.auth-head .app-mark .bi-hdd-rack')).not.toBeNull();
    expect(within(card).getByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Giám sát Tủ Rack Server · Node 01');
    expect(document.querySelector('.auth-plate')).toBeNull();
    fireEvent.click(byId('showRegister'));
    const reg = byId('registerBox');
    expect(reg.querySelector('.auth-head')).not.toBeNull();
    expect(reg).toHaveTextContent('Tài khoản thường, chỉ xem số liệu');
  });
});

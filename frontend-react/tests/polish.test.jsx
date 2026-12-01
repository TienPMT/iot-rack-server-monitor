import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { waitFor, act, fireEvent, screen } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { formatVnClock } from '../src/lib/format.js';

const ROOT = resolve(__dirname, '..');
const TOPIC = 'rack01/telemetry';
const REPO_URL = 'https://github.com/TienPMT/iot-rack-server-monitor';
const FOOTER_TEXT = 'Bài tập lớn Internet of Things · Trường ĐH Công Thương TP.HCM';
const byId = (id) => document.getElementById(id);

function setup({ routes = {}, storage = { token: 't', role: 'user' }, hash } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch(routes);
  return renderApp({ storage, hash });
}

function reading(payload) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
  });
}

describe('tab title', () => {
  it('index.html has the Vietnamese product title and the icon link', () => {
    const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<title>Giám sát Tủ Rack Server</title>');
    expect(html).toMatch(/<link rel="icon"[^>]*href="\.\/icons\/icon\.svg"/);
  });
});

describe('footer', () => {
  function expectFooter() {
    const footer = document.querySelector('footer');
    expect(footer).not.toBeNull();
    expect(footer).toHaveTextContent(FOOTER_TEXT);
    const link = footer.querySelector('a');
    expect(link).toHaveAttribute('href', REPO_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }

  it('dashboard shows the course footer with the repo link', async () => {
    setup();
    await waitFor(() => expect(byId('deviceBadge')).not.toBeNull());
    expectFooter();
  });

  it('login page shows the same footer', () => {
    setup({ storage: {}, hash: '#/login' });
    expectFooter();
  });
});

describe('metrics updated time', () => {
  it('waits for the first reading, then shows the Vietnam clock of the reading', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T03:07:00Z'));
    setup();
    expect(byId('metricsUpdatedAt')).toHaveTextContent('Đang chờ số đo đầu tiên...');
    expect(byId('currentTemp')).toHaveTextContent('-- °C');
    reading({ temperature: 30, humidity: 50, water_leak: false });
    expect(byId('metricsUpdatedAt')).toHaveTextContent(
      'Cập nhật lúc ' + formatVnClock(new Date('2026-11-30T03:07:00Z'))
    );
    expect(byId('metricsUpdatedAt')).toHaveTextContent('10:07');
  });
});

describe('history loading spinner', () => {
  it('shows a status spinner while the history request is pending and removes it after', async () => {
    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    setup({
      routes: {
        'GET /api/history?range=24h': async () => {
          await gate;
          return { status: 200, body: [] };
        },
      },
    });
    fireEvent.click(document.querySelector('[data-range="24h"]'));
    const el = (await screen.findByText('Đang tải lịch sử...')).closest('[role="status"]');
    expect(el).not.toBeNull();
    expect(el).toHaveTextContent('Đang tải lịch sử...');
    expect(el.querySelector('.spinner-border.spinner-border-sm')).not.toBeNull();
    await act(async () => {
      release();
      await gate;
    });
    await waitFor(() => expect(screen.queryByText('Đang tải lịch sử...')).toBeNull());
  });

  it('spinner is removed when the request fails and when switching back to realtime', async () => {
    setup({ routes: { 'GET /api/history?range=1h': { status: 500, body: null } } });
    fireEvent.click(document.querySelector('[data-range="1h"]'));
    await waitFor(() => expect(byId('historyMsg').textContent).not.toBe(''));
    expect(screen.queryByText('Đang tải lịch sử...')).toBeNull();
  });

  it('switching to realtime while a request is pending clears the spinner', async () => {
    const never = new Promise(() => {});
    setup({ routes: { 'GET /api/history?range=7d': () => never } });
    fireEvent.click(document.querySelector('[data-range="7d"]'));
    await screen.findByText('Đang tải lịch sử...');
    fireEvent.click(document.querySelector('[data-range="realtime"]'));
    await waitFor(() => expect(screen.queryByText('Đang tải lịch sử...')).toBeNull());
  });
});

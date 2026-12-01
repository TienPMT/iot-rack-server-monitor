import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { formatDuration } from '../src/lib/format.js';

const STATUS_URL = 'GET /api/device/status';
const TITLE = 'Bảng sự kiện';

const EVENTS = [
  { status: 'online', at: '2026-11-17T00:00:00.000Z', offline_duration_ms: 303000 },
  { status: 'offline', at: '2026-11-16T23:54:57.000Z', offline_duration_ms: null },
];

function setup(body) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', mqttUsername: 'u', mqttPassword: 'p', telemetryTopic: 'rack01/telemetry' };
  const calls = installFetch({ [STATUS_URL]: { status: 200, body } });
  renderApp({ storage: { token: 't', role: 'user' } });
  return calls;
}

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(45000)).toBe('45 giây');
    expect(formatDuration(303000)).toBe('5 phút 3 giây');
    expect(formatDuration(7380000)).toBe('2 giờ 3 phút');
  });
  it('returns empty string for missing or invalid values', () => {
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(undefined)).toBe('');
    expect(formatDuration(-5)).toBe('');
    expect(formatDuration('x')).toBe('');
  });
});

describe('event board (device events from the server)', () => {
  it('renders events newest first with Vietnam time and exact offline duration', async () => {
    setup({ status: 'online', events: EVENTS });
    await screen.findByText(TITLE);
    const board = document.getElementById('eventBoard');
    await waitFor(() => expect(within(board).getAllByRole('row').length).toBe(3));
    const rows = within(board).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Thiết bị trực tuyến lại');
    expect(rows[0]).toHaveTextContent('Sau 5 phút 3 giây');
    expect(rows[0]).toHaveTextContent('07:00');
    expect(rows[0].querySelector('.board-status')).toHaveClass('tone-ok');
    expect(rows[1]).toHaveTextContent('Mất kết nối thiết bị');
    expect(rows[1].querySelector('.board-status')).toHaveClass('tone-crit');
  });

  it('empty board shows Chưa có sự kiện', async () => {
    setup({ status: 'unknown', events: [] });
    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    expect(screen.getByText('Chưa có sự kiện')).toBeInTheDocument();
  });

  it('events missing (old backend) still shows the board, empty', async () => {
    setup({ status: 'online' });
    await waitFor(() => expect(document.getElementById('deviceBadge')).toHaveTextContent('Thiết bị trực tuyến'));
    expect(screen.getByText(TITLE)).toBeInTheDocument();
    expect(screen.getByText('Chưa có sự kiện')).toBeInTheDocument();
  });

  it('no extra request: board reuses the status poll', async () => {
    const calls = setup({ status: 'online', events: EVENTS });
    await screen.findByText(TITLE);
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/device/status')).toHaveLength(1));
    expect(calls.filter((c) => /event/i.test(c.url))).toHaveLength(0);
  });
});

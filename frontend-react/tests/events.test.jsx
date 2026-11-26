import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { formatDuration } from '../src/lib/format.js';

const STATUS_URL = 'GET /api/device/status';
const TITLE = 'Lịch sử kết nối thiết bị';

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

describe('device events panel', () => {
  it('renders events newest first with Vietnam time', async () => {
    setup({ status: 'online', events: EVENTS });
    const title = await screen.findByText(TITLE);
    const card = title.closest('.card');
    const items = within(card).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Trực tuyến trở lại sau 5 phút 3 giây');
    expect(items[0]).toHaveTextContent('07:00');
    expect(items[1]).toHaveTextContent('Mất kết nối');
    expect(items[1].querySelector('.badge')).toHaveClass('bg-danger');
    expect(items[0].querySelector('.badge')).toHaveClass('bg-success');
  });

  it('empty events shows Chưa có sự kiện', async () => {
    setup({ status: 'unknown', events: [] });
    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    expect(screen.getByText('Chưa có sự kiện')).toBeInTheDocument();
  });

  it('events missing (old backend) hides panel', async () => {
    const calls = setup({ status: 'online' });
    await waitFor(() => expect(document.getElementById('deviceBadge')).toHaveTextContent('Thiết bị trực tuyến'));
    expect(calls.length).toBeGreaterThan(0);
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('no extra request: panel reuses the status poll', async () => {
    const calls = setup({ status: 'online', events: EVENTS });
    await screen.findByText(TITLE);
    const statusCalls = calls.filter((c) => c.url === '/api/device/status');
    expect(statusCalls).toHaveLength(1);
    expect(calls.filter((c) => /event/i.test(c.url))).toHaveLength(0);
  });
});

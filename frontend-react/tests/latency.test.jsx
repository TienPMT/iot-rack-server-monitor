import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { formatMs } from '../src/lib/latency.js';
import LatencyCard from '../src/components/LatencyCard.jsx';

const URL = '/api/metrics/latency?range=24h';
const ROUTE = 'GET ' + URL;
const FULL = { range: '24h', count: 15, avg: 200, p50: 120, p95: 480, max: 1200, lost: 1 };

function setup(routes) {
  window.localStorage.setItem('token', 't');
  window.localStorage.setItem('role', 'user');
  return installFetch(routes);
}

describe('formatMs', () => {
  it('formats null, milliseconds and seconds', () => {
    expect(formatMs(null)).toBe('--');
    expect(formatMs(120)).toBe('120 ms');
    expect(formatMs(1200)).toBe('1.20 s');
  });
  it('treats missing and invalid values as --', () => {
    expect(formatMs(undefined)).toBe('--');
    expect(formatMs('x')).toBe('--');
    expect(formatMs(NaN)).toBe('--');
  });
  it('rounds milliseconds and switches to seconds at 1000', () => {
    expect(formatMs(0)).toBe('0 ms');
    expect(formatMs(119.6)).toBe('120 ms');
    expect(formatMs(1000)).toBe('1.00 s');
  });
});

describe('latency card', () => {
  it('fetches /api/metrics/latency?range=24h with Bearer token', async () => {
    const calls = setup({ [ROUTE]: { status: 200, body: FULL } });
    render(<LatencyCard />);
    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].method).toBe('GET');
    expect(calls[0].url).toBe(URL);
    expect(calls[0].headers.Authorization).toBe('Bearer t');
  });

  it('shows the board title', async () => {
    setup({ [ROUTE]: { status: 200, body: FULL } });
    render(<LatencyCard />);
    expect(screen.getByRole('heading', { name: /Độ trễ lệnh \(24 giờ\)/ })).toBeInTheDocument();
    await screen.findByText('120 ms');
  });

  it('shows p50/p95/max/lost/count', async () => {
    setup({ [ROUTE]: { status: 200, body: FULL } });
    render(<LatencyCard />);
    await waitFor(() => expect(document.getElementById('latP50')).toHaveTextContent('120 ms'));
    expect(document.getElementById('latP95')).toHaveTextContent('480 ms');
    expect(document.getElementById('latMax')).toHaveTextContent('1.20 s');
    expect(document.getElementById('latLost')).toHaveTextContent('1');
    expect(document.getElementById('latCount')).toHaveTextContent('15');
  });

  it('count 0 shows "Chưa có lệnh nào trong 24 giờ"', async () => {
    setup({ [ROUTE]: { status: 200, body: { range: '24h', count: 0, avg: null, p50: null, p95: null, max: null, lost: 0 } } });
    render(<LatencyCard />);
    const empty = await screen.findByText('Chưa có lệnh nào trong 24 giờ');
    expect(empty).toBeInTheDocument();
    expect(document.getElementById('latP50')).toBeNull();
  });

  it('count 0 with lost>0 also shows the unanswered count', async () => {
    setup({ [ROUTE]: { status: 200, body: { range: '24h', count: 0, avg: null, p50: null, p95: null, max: null, lost: 2 } } });
    render(<LatencyCard />);
    expect(await screen.findByText('Chưa có lệnh nào trong 24 giờ · 2 lệnh không phản hồi')).toBeInTheDocument();
  });

  it('500 shows "Không tải được số liệu độ trễ"', async () => {
    setup({ [ROUTE]: { status: 500, body: { message: 'x' } } });
    render(<LatencyCard />);
    expect(await screen.findByText('Không tải được số liệu độ trễ')).toBeInTheDocument();
    expect(document.getElementById('latP50')).toBeNull();
  });

  it('loading shows spinner role=status', async () => {
    let release;
    setup({ [ROUTE]: () => new Promise((resolve) => { release = () => resolve({ status: 200, body: FULL }); }) });
    render(<LatencyCard />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    await waitFor(() => expect(release).toBeTypeOf('function'));
    await act(async () => { release(); });
    await screen.findByText('120 ms');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('refreshes every 60 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const calls = setup({ [ROUTE]: { status: 200, body: FULL } });
    render(<LatencyCard />);
    await waitFor(() => expect(calls.length).toBe(1));
    await act(async () => { vi.advanceTimersByTime(60000); });
    await waitFor(() => expect(calls.length).toBe(2));
  });

  it('stops refreshing after unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const calls = setup({ [ROUTE]: { status: 200, body: FULL } });
    const { unmount } = render(<LatencyCard />);
    await waitFor(() => expect(calls.length).toBe(1));
    unmount();
    await act(async () => { vi.advanceTimersByTime(120000); });
    expect(calls.length).toBe(1);
  });
});

describe('dashboard integration', () => {
  function mount(role, hash) {
    window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', mqttUsername: 'u', mqttPassword: 'p', telemetryTopic: 'rack01/telemetry' };
    const calls = installFetch({ [ROUTE]: { status: 200, body: FULL }, 'GET /api/device/status': { status: 200, body: { status: 'online' } } });
    renderApp({ storage: { token: 't', role }, hash });
    return calls;
  }

  it.each(['user', 'admin'])('%s does not see the latency card on the overview', async (role) => {
    const calls = mount(role, '#/');
    await waitFor(() => expect(document.getElementById('eventBoard')).not.toBeNull());
    expect(document.getElementById('latencyCard')).toBeNull();
    expect(calls.some((c) => c.url === URL)).toBe(false);
  });

  it('admin sees the latency card on the control tab, inside #controlStats', async () => {
    mount('admin', '#/control');
    await waitFor(() => expect(document.getElementById('latP50')).toHaveTextContent('120 ms'));
    const card = document.getElementById('latencyCard');
    expect(document.getElementById('controlStats')).toContainElement(card);
    expect(card).toHaveClass('card');
    expect(card.querySelector('.panel-head')).not.toBeNull();
  });
});

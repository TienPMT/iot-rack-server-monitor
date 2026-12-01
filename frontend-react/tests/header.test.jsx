import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { DEVICE_POLL_MS } from '../src/hooks/useDeviceStatus.js';

const STATUS_URL = '/api/device/status';
const statusCalls = (calls) => calls.filter((c) => c.url === STATUS_URL);
const badge = () => document.getElementById('deviceBadge');

function setup(routes = {}, storage = { token: 't', role: 'admin' }) {
  const calls = installFetch(routes);
  const utils = renderApp({ storage });
  return { calls, ...utils };
}

describe('header', () => {
  it('role label shows Quản trị viên for admin', async () => {
    setup({}, { token: 't', role: 'admin' });
    await waitFor(() => expect(document.getElementById('userRole')).toHaveTextContent('Quản trị viên'));
  });

  it('role label shows Người dùng for user', async () => {
    setup({}, { token: 't', role: 'user' });
    await waitFor(() => expect(document.getElementById('userRole')).toHaveTextContent('Người dùng'));
  });

  it('logout clears session and navigates to login', async () => {
    setup();
    await userEvent.setup().click(document.getElementById('logoutBtn'));
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('role')).toBeNull();
    await waitFor(() => expect(window.location.hash).toBe('#/login'));
    expect(await screen.findByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeInTheDocument();
  });

  it('mode badge shows placeholder until rules are loaded', () => {
    setup();
    const el = document.getElementById('modeBadge');
    expect(el).toHaveTextContent('Chế độ: chưa rõ');
    expect(el).toHaveClass('bg-secondary');
  });

  for (const [status, label, cls] of [
    ['online', 'Thiết bị trực tuyến', 'bg-success'],
    ['offline', 'Thiết bị mất kết nối', 'bg-danger'],
    ['unknown', 'Chưa rõ trạng thái', 'bg-secondary'],
  ]) {
    it(`badge ${status}`, async () => {
      const { calls } = setup({
        [`GET ${STATUS_URL}`]: { status: 200, body: { status, since: null, events: [] } },
      });
      await waitFor(() => expect(badge()).toHaveTextContent(label));
      expect(badge()).toHaveClass(cls);
      expect(statusCalls(calls).length).toBeGreaterThanOrEqual(1);
    });
  }

  it('badge shows unknown on 500', async () => {
    setup({ [`GET ${STATUS_URL}`]: { status: 500, body: { error: 'x' } } });
    await waitFor(() => expect(badge()).toHaveTextContent('Chưa rõ trạng thái'));
    expect(badge()).toHaveClass('bg-secondary');
  });

  it('badge is "Đang tải..." before response', async () => {
    setup({ [`GET ${STATUS_URL}`]: () => new Promise(() => {}) });
    expect(badge()).toHaveTextContent('Đang tải...');
    expect(badge()).toHaveClass('bg-secondary');
  });

  it('device status polled every 15000 ms', async () => {
    expect(DEVICE_POLL_MS).toBe(15000);
    vi.useFakeTimers();
    const { calls } = setup({
      [`GET ${STATUS_URL}`]: { status: 200, body: { status: 'online', since: null, events: [] } },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(statusCalls(calls)).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(statusCalls(calls)).toHaveLength(2);
  });

  it('polling stops on unmount', async () => {
    vi.useFakeTimers();
    const { calls, unmount } = setup({
      [`GET ${STATUS_URL}`]: { status: 200, body: { status: 'online', since: null, events: [] } },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    unmount();
    const before = statusCalls(calls).length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(statusCalls(calls)).toHaveLength(before);
  });
});

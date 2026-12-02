import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';

const STATUS = 'GET /api/device/status';
const MSG_NETWORK = 'Không kết nối được máy chủ';
const MSG_SERVER = 'Máy chủ gặp lỗi, thử lại sau';
const storage = { token: 't', role: 'admin' };

describe('toast notifications for API errors', () => {
  it('network failure on device status shows toast Không kết nối được máy chủ', async () => {
    installFetch({ [STATUS]: { reject: true } });
    renderApp({ storage });
    const toast = await screen.findByText(MSG_NETWORK);
    const alert = toast.closest('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert.closest('.toast-container')).not.toBeNull();
  });

  it('5xx shows toast Máy chủ gặp lỗi, thử lại sau', async () => {
    installFetch({ [STATUS]: { status: 500, body: null } });
    renderApp({ storage });
    const toast = await screen.findByText(MSG_SERVER);
    expect(toast.closest('[role="alert"]')).not.toBeNull();
    expect(toast.closest('.toast-container')).not.toBeNull();
  });

  for (const status of [400, 403, 409]) {
    it(`${status} does not toast`, async () => {
      installFetch({ [STATUS]: { status, body: { message: 'x' } } });
      renderApp({ storage });
      await waitFor(() => expect(document.getElementById('deviceBadge')).toHaveTextContent('Chưa rõ trạng thái'));
      expect(screen.queryByText(MSG_NETWORK)).toBeNull();
      expect(screen.queryByText(MSG_SERVER)).toBeNull();
      expect(document.querySelector('.toast-container [role="alert"]')).toBeNull();
    });
  }

  it('same text is not stacked twice while visible', async () => {
    const calls = installFetch({
      [STATUS]: { reject: true },
      'GET /api/rules': { reject: true },
    });
    renderApp({ storage });
    await screen.findByText(MSG_NETWORK);
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/rules').length).toBeGreaterThan(0));
    await act(async () => {});
    expect(screen.getAllByText(MSG_NETWORK)).toHaveLength(1);
  });

  it('toast auto-dismisses after 5000 ms', async () => {
    vi.useFakeTimers();
    installFetch({ [STATUS]: { reject: true } });
    renderApp({ storage });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(MSG_NETWORK)).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4999);
    });
    expect(screen.getByText(MSG_NETWORK)).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.queryByText(MSG_NETWORK)).toBeNull();
  });

  it('close button dismisses', async () => {
    installFetch({ [STATUS]: { status: 503, body: null } });
    renderApp({ storage });
    await screen.findByText(MSG_SERVER);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByText(MSG_SERVER)).toBeNull();
  });
});

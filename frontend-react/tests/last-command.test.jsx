import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import LastCommandCard from '../src/components/LastCommandCard.jsx';
import {
  lastCommandText,
  lastCommandStatusText,
  LAST_COMMAND_EMPTY_TEXT,
  LAST_COMMAND_ERROR_TEXT,
  LAST_COMMAND_POLL_MS,
} from '../src/lib/lastCommand.js';

const ROUTE = 'GET /api/control/last';
// 08:53:50 UTC = 15:53:50 giờ Việt Nam.
const SENT_AT = Date.UTC(2026, 11, 3, 8, 53, 50);
const AUTO = { commands: { fan: 'ON', alarm: 'ON', power: 'OFF' }, cmd_id: 'c1', sent_at: SENT_AT, source: 'auto' };
const ACKED_AT = SENT_AT + 120;
const EMPTY = { commands: null, cmd_id: null, sent_at: null, source: null, acked_at: null, actor: null };
const MANUAL_ACKED = { ...AUTO, source: 'manual', actor: 'admin', acked_at: ACKED_AT };
const AUTO_TEXT = 'Lệnh gần nhất (tự động): quạt ON, còi ON, nguồn OFF, lúc 15:53:50';

function setup(routes) {
  window.localStorage.setItem('token', 't');
  window.localStorage.setItem('role', 'user');
  return installFetch(routes);
}

describe('lastCommandText', () => {
  it('formats an auto command with power and Vietnam time', () => {
    expect(lastCommandText(AUTO)).toBe(AUTO_TEXT);
  });

  it('labels a manual command as thủ công', () => {
    expect(lastCommandText({ ...AUTO, source: 'manual' })).toMatch(/^Lệnh gần nhất \(thủ công\): /);
  });

  it('returns null for the empty shape', () => {
    expect(lastCommandText(EMPTY)).toBeNull();
  });
});

describe('lastCommandStatusText', () => {
  it('shows the ack latency from acked_at - sent_at', () => {
    expect(lastCommandStatusText({ ...AUTO, acked_at: ACKED_AT })).toBe('đã xác nhận, 120 ms');
  });

  it('says chưa xác nhận when acked_at is null', () => {
    expect(lastCommandStatusText({ ...AUTO, acked_at: null })).toBe('chưa xác nhận');
  });

  it('names the actor of a manual command', () => {
    expect(lastCommandStatusText(MANUAL_ACKED)).toBe('đã xác nhận, 120 ms · bởi admin');
  });

  it('does not name an actor for an auto command', () => {
    expect(lastCommandStatusText({ ...AUTO, actor: 'admin' })).toBe('chưa xác nhận');
  });

  it('returns null for the empty shape', () => {
    expect(lastCommandStatusText(EMPTY)).toBeNull();
  });
});

describe('last command card', () => {
  it('polls every 5 seconds', () => {
    expect(LAST_COMMAND_POLL_MS).toBe(5000);
  });

  it('fetches /api/control/last with the Bearer token', async () => {
    const calls = setup({ [ROUTE]: { status: 200, body: AUTO } });

    render(<LastCommandCard />);

    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].url).toBe('/api/control/last');
    expect(calls[0].headers.Authorization).toBe('Bearer t');
  });

  it('shows the auto command including power OFF', async () => {
    setup({ [ROUTE]: { status: 200, body: AUTO } });

    render(<LastCommandCard />);

    expect(await screen.findByText(AUTO_TEXT)).toBeInTheDocument();
  });

  it('shows the ack state and actor under the command', async () => {
    setup({ [ROUTE]: { status: 200, body: MANUAL_ACKED } });

    render(<LastCommandCard />);

    expect(await screen.findByText('đã xác nhận, 120 ms · bởi admin')).toBeInTheDocument();
  });

  it('shows the empty text when nothing was sent yet', async () => {
    setup({ [ROUTE]: { status: 200, body: EMPTY } });

    render(<LastCommandCard />);

    expect(await screen.findByText(LAST_COMMAND_EMPTY_TEXT)).toBeInTheDocument();
  });

  it('shows a friendly error without the server message when the request fails', async () => {
    setup({ [ROUTE]: { status: 500, body: { message: 'Loi may chu.' } } });

    render(<LastCommandCard />);

    expect(await screen.findByText(LAST_COMMAND_ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/Loi may chu/)).toBeNull();
  });
});

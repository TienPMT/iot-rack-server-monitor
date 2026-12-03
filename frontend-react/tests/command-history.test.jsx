import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import CommandHistoryCard from '../src/components/CommandHistoryCard.jsx';
import { COMMAND_HISTORY_ERROR_TEXT, commandHistoryPath } from '../src/lib/commandHistory.js';
import { NEXT_TEXT, PREV_TEXT } from '../src/components/Pagination.jsx';

// 08:53:50 UTC = 15:53:50 giờ Việt Nam.
const SENT_AT = new Date(Date.UTC(2026, 11, 3, 8, 53, 50)).toISOString();
const MANUAL = {
  cmd_id: 'c2',
  commands: { fan: 'ON', alarm: 'OFF', power: 'ON' },
  source: 'manual',
  actor: 'admin',
  sent_at: SENT_AT,
  acked_at: SENT_AT,
  latency_ms: 120,
};
const AUTO = { ...MANUAL, cmd_id: 'c1', source: 'auto', actor: null, acked_at: null, latency_ms: null };
const pageBody = (page, total, items = [MANUAL, AUTO]) => ({ items, page, limit: 10, total });
const route = (page) => `GET ${commandHistoryPath(page)}`;
const byId = (id) => document.getElementById(id);

function setup(routes) {
  window.localStorage.setItem('token', 't');
  window.localStorage.setItem('role', 'admin');
  return installFetch(routes);
}

describe('command history card', () => {
  it('renders one row per command with time, source, actor, commands and ack', async () => {
    setup({ [route(1)]: { status: 200, body: pageBody(1, 2) } });

    render(<CommandHistoryCard />);

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => [...r.cells].map((c) => c.textContent))).toEqual([
      ['03/12 15:53:50', 'thủ công', 'admin', 'ON', 'OFF', 'ON', '120 ms'],
      ['03/12 15:53:50', 'tự động', '--', 'ON', 'OFF', 'ON', 'chưa'],
    ]);
  });

  it('requests the next page with Sau and the previous page with Trước', async () => {
    const calls = setup({
      [route(1)]: { status: 200, body: pageBody(1, 15) },
      [route(2)]: { status: 200, body: pageBody(2, 15, [AUTO]) },
    });
    render(<CommandHistoryCard />);
    await screen.findByText('Trang 1/2');

    fireEvent.click(screen.getByRole('button', { name: NEXT_TEXT }));
    await screen.findByText('Trang 2/2');
    fireEvent.click(screen.getByRole('button', { name: PREV_TEXT }));
    await screen.findByText('Trang 1/2');

    expect(calls.map((c) => c.url)).toEqual([commandHistoryPath(1), commandHistoryPath(2), commandHistoryPath(1)]);
  });

  it('disables Trước on the first page and Sau on the last page', async () => {
    setup({ [route(1)]: { status: 200, body: pageBody(1, 2) } });

    render(<CommandHistoryCard />);
    await screen.findByText('Trang 1/1');

    expect(screen.getByRole('button', { name: PREV_TEXT })).toBeDisabled();
    expect(screen.getByRole('button', { name: NEXT_TEXT })).toBeDisabled();
  });

  it('refresh reloads the current page', async () => {
    const calls = setup({ [route(1)]: { status: 200, body: pageBody(1, 2) } });
    render(<CommandHistoryCard />);
    await screen.findByRole('table');

    fireEvent.click(byId('commandHistoryRefresh'));

    await waitFor(() => expect(calls.length).toBe(2));
    expect(calls[1].url).toBe(commandHistoryPath(1));
  });

  it('shows a generic error without the server message when the request fails', async () => {
    setup({ [route(1)]: { status: 400, body: { message: 'limit phai tu 1 den 100' } } });

    render(<CommandHistoryCard />);

    expect(await screen.findByText(COMMAND_HISTORY_ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/limit phai/)).toBeNull();
  });
});

describe('command history page', () => {
  function renderDashboard(role, hash = '#/commands') {
    window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: 'rack01/telemetry' };
    installFetch({ [route(1)]: { status: 200, body: pageBody(1, 2) } });
    renderApp({ storage: { token: 't', role }, hash });
  }

  it('is shown to admin on its own page /commands without the overview widgets', async () => {
    renderDashboard('admin');

    await waitFor(() => expect(byId('commandHistoryCard')).not.toBeNull());
    expect(byId('statusStrip')).toBeNull();
  });

  it('is not on the overview page for admin', () => {
    renderDashboard('admin', '#/');

    expect(byId('commandHistoryCard')).toBeNull();
  });

  it('is hidden for the user role', () => {
    renderDashboard('user');

    expect(byId('commandHistoryCard')).toBeNull();
  });
});

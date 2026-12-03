import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import AuditLogCard from '../src/components/AuditLogCard.jsx';
import { actionLabel, auditDetailText, auditPath, AUDIT_EMPTY_TEXT, AUDIT_ERROR_TEXT } from '../src/lib/audit.js';
import { NEXT_TEXT } from '../src/components/Pagination.jsx';

// 08:53:50 UTC = 15:53:50 giờ Việt Nam.
const AT = new Date(Date.UTC(2026, 11, 3, 8, 53, 50)).toISOString();
const RULES = {
  id: 'e1',
  at: AT,
  actor: 'admin',
  action: 'rules.update',
  target: 'rules',
  detail: { fan_temp_threshold: { from: 45, to: 28 } },
};
const CONTROL = {
  id: 'e2',
  at: AT,
  actor: 'admin',
  action: 'control.manual',
  target: 'c-9',
  detail: { fan: 'ON', alarm: 'OFF', power: 'ON' },
};
const pageBody = (page, total, items = [RULES, CONTROL]) => ({ items, page, limit: 10, total });
const route = (page) => `GET ${auditPath(page)}`;
const byId = (id) => document.getElementById(id);

function setup(routes) {
  window.localStorage.setItem('token', 't');
  window.localStorage.setItem('role', 'admin');
  return installFetch(routes);
}

describe('audit detail text', () => {
  it('shows a rule change as field: from -> to', () => {
    expect(auditDetailText(RULES)).toBe('fan_temp_threshold: 45 -> 28');
  });

  it('joins several changed fields with commas', () => {
    const entry = { action: 'rules.update', detail: { mode: { from: 'auto', to: 'manual' }, fan_rule_enabled: { from: true, to: false } } };

    expect(auditDetailText(entry)).toBe('mode: auto -> manual, fan_rule_enabled: true -> false');
  });

  it('shows a missing old value as --', () => {
    expect(auditDetailText({ action: 'rules.update', detail: { mode: { from: null, to: 'auto' } } })).toBe('mode: -- -> auto');
  });

  it('shows manual commands in Vietnamese', () => {
    expect(auditDetailText(CONTROL)).toBe('quạt ON, còi OFF, nguồn ON');
  });

  it('shows user status and role changes with Vietnamese labels', () => {
    const entry = { action: 'user.update', detail: { status: { from: 'pending', to: 'active' }, role: { from: 'user', to: 'admin' } } };

    expect(auditDetailText(entry)).toBe('trạng thái: Chờ duyệt -> Hoạt động, quyền: Người dùng -> Quản trị viên');
  });

  it('shows the role of a created user', () => {
    expect(auditDetailText({ action: 'user.create', detail: { role: 'admin' } })).toBe('quyền: Quản trị viên');
  });

  it.each([null, undefined, {}, 'text'])('shows -- for empty detail %s', (detail) => {
    expect(auditDetailText({ action: 'user.register', detail })).toBe('--');
  });

  it('labels every known action in Vietnamese and keeps unknown actions as is', () => {
    expect(['rules.update', 'control.manual', 'user.register', 'user.create', 'user.update'].map(actionLabel)).toEqual([
      'Đổi cấu hình quy tắc',
      'Điều khiển thủ công',
      'Tự đăng ký tài khoản',
      'Tạo tài khoản',
      'Cập nhật tài khoản',
    ]);
    expect(actionLabel('x.y')).toBe('x.y');
  });
});

describe('audit log card', () => {
  it('renders one row per entry with time, actor, action, target and detail', async () => {
    setup({ [route(1)]: { status: 200, body: pageBody(1, 2) } });

    render(<AuditLogCard />);

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => [...r.cells].map((c) => c.textContent))).toEqual([
      ['03/12 15:53:50', 'admin', 'Đổi cấu hình quy tắc', 'rules', 'fan_temp_threshold: 45 -> 28'],
      ['03/12 15:53:50', 'admin', 'Điều khiển thủ công', 'c-9', 'quạt ON, còi OFF, nguồn ON'],
    ]);
  });

  it('shows the empty text when there is no entry', async () => {
    setup({ [route(1)]: { status: 200, body: pageBody(1, 0, []) } });

    render(<AuditLogCard />);

    expect(await screen.findByText(AUDIT_EMPTY_TEXT)).toBeInTheDocument();
  });

  it('requests the next page with Sau', async () => {
    const calls = setup({
      [route(1)]: { status: 200, body: pageBody(1, 15) },
      [route(2)]: { status: 200, body: pageBody(2, 15, [CONTROL]) },
    });
    render(<AuditLogCard />);
    await screen.findByText('Trang 1/2');

    fireEvent.click(screen.getByRole('button', { name: NEXT_TEXT }));

    await screen.findByText('Trang 2/2');
    expect(calls.map((c) => c.url)).toEqual([auditPath(1), auditPath(2)]);
  });

  it('refresh reloads the current page', async () => {
    const calls = setup({ [route(1)]: { status: 200, body: pageBody(1, 2) } });
    render(<AuditLogCard />);
    await screen.findByRole('table');

    fireEvent.click(byId('auditRefresh'));

    await waitFor(() => expect(calls.length).toBe(2));
    expect(calls[1].url).toBe(auditPath(1));
  });

  it('shows a generic error without the server message when the request fails', async () => {
    setup({ [route(1)]: { status: 500, body: { message: 'MongoServerError: boom' } } });

    render(<AuditLogCard />);

    expect(await screen.findByText(AUDIT_ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/MongoServerError/)).toBeNull();
  });
});

describe('audit log page', () => {
  function renderDashboard(role, hash = '#/audit') {
    window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: 'rack01/telemetry' };
    installFetch({ [route(1)]: { status: 200, body: pageBody(1, 2) } });
    renderApp({ storage: { token: 't', role }, hash });
  }

  it('is shown to admin on its own page /audit without the overview widgets', async () => {
    renderDashboard('admin');

    await waitFor(() => expect(byId('auditCard')).not.toBeNull());
    expect(byId('statusStrip')).toBeNull();
  });

  it('is not on the overview page for admin', () => {
    renderDashboard('admin', '#/');

    expect(byId('auditCard')).toBeNull();
  });

  it('is hidden for the user role', () => {
    renderDashboard('user');

    expect(byId('auditCard')).toBeNull();
  });
});

import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { fakeToken } from './helpers/token.js';
import UserManagementCard from '../src/components/UserManagementCard.jsx';
import {
  userPath,
  usersPath,
  userActions,
  validateUserForm,
  ACTION_FAILED_TEXT,
  CONFLICT_TEXT,
  DUPLICATE_USER_TEXT,
  LAST_ADMIN_TEXT,
  USER_CREATED_TEXT,
  USER_NOT_FOUND_TEXT,
  USERS_ERROR_TEXT,
  USERS_PATH,
} from '../src/lib/users.js';
import { NEXT_TEXT } from '../src/components/Pagination.jsx';

const SELF_ID = 'a1';
// 03/12/2026 theo giờ Việt Nam.
const CREATED = new Date(Date.UTC(2026, 11, 3, 8, 0, 0)).toISOString();
const ME = { id: SELF_ID, username: 'boss', role: 'admin', status: 'active', created_at: CREATED };
const PENDING = { id: 'u2', username: 'newbie', role: 'user', status: 'pending', created_at: CREATED };
const ACTIVE = { id: 'u3', username: 'ops', role: 'user', status: 'active', created_at: CREATED };
const DISABLED = { id: 'u4', username: 'old', role: 'admin', status: 'disabled', created_at: CREATED };
const ALL = [ME, PENDING, ACTIVE, DISABLED];
const pageBody = (page, total, items = ALL) => ({ items, page, limit: 10, total });
const listRoute = (page) => `GET ${usersPath(page)}`;
const patchRoute = (id) => `PATCH ${userPath(id)}`;
const byId = (id) => document.getElementById(id);

function setup(routes) {
  window.localStorage.setItem('token', fakeToken({ userId: SELF_ID, username: 'boss', role: 'admin' }));
  window.localStorage.setItem('role', 'admin');
  return installFetch({ [listRoute(1)]: { status: 200, body: pageBody(1, ALL.length) }, ...routes });
}

const rowOf = (username) => screen.getByText(username).closest('tr');
const buttonsIn = (row) => within(row).queryAllByRole('button').map((b) => b.textContent);

async function renderCard(routes = {}) {
  const calls = setup(routes);
  render(<UserManagementCard />);
  await screen.findByRole('table');
  return calls;
}

async function fillCreate(user, { username = 'tech01', password = 'password1', role } = {}) {
  if (username) await user.type(byId('newUsername'), username);
  if (password) await user.type(byId('newPassword'), password);
  if (role) await user.selectOptions(byId('newRole'), role);
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
}

describe('user actions per row', () => {
  it('offers Duyệt and Đổi quyền for a pending user', () => {
    expect(userActions(PENDING, SELF_ID)).toEqual([
      { label: 'Duyệt', patch: { status: 'active' } },
      { label: 'Đổi quyền', patch: { role: 'admin' } },
    ]);
  });

  it('offers Khóa for an active user', () => {
    expect(userActions(ACTIVE, SELF_ID)[0]).toEqual({ label: 'Khóa', patch: { status: 'disabled' } });
  });

  it('offers Mở khóa and demotion for a disabled admin', () => {
    expect(userActions(DISABLED, SELF_ID)).toEqual([
      { label: 'Mở khóa', patch: { status: 'active' } },
      { label: 'Đổi quyền', patch: { role: 'user' } },
    ]);
  });

  it('offers nothing on the current admin own row', () => {
    expect(userActions(ME, SELF_ID)).toEqual([]);
  });
});

describe('create user form validation', () => {
  it('accepts a valid username, password and role', () => {
    expect(validateUserForm({ username: 'abc', password: '12345678', role: 'user' })).toEqual({});
  });

  it.each([
    ['too short username', { username: 'ab', password: '12345678', role: 'user' }, 'username'],
    ['too long username', { username: 'a'.repeat(33), password: '12345678', role: 'user' }, 'username'],
    ['too short password', { username: 'abc', password: '1234567', role: 'user' }, 'password'],
    ['unknown role', { username: 'abc', password: '12345678', role: 'root' }, 'role'],
  ])('rejects %s', (_name, form, field) => {
    expect(Object.keys(validateUserForm(form))).toEqual([field]);
  });
});

describe('user management card', () => {
  it('renders username, role, status badge and created date per row', async () => {
    await renderCard();

    const rows = within(byId('usersTable')).getAllByRole('row').slice(1);
    expect(rows.map((r) => [...r.cells].slice(0, 4).map((c) => c.textContent))).toEqual([
      ['boss (bạn)', 'Quản trị viên', 'Hoạt động', '03/12/2026'],
      ['newbie', 'Người dùng', 'Chờ duyệt', '03/12/2026'],
      ['ops', 'Người dùng', 'Hoạt động', '03/12/2026'],
      ['old', 'Quản trị viên', 'Đã khóa', '03/12/2026'],
    ]);
    expect(within(rows[1]).getByText('Chờ duyệt')).toHaveClass('badge');
  });

  it('shows no action button on the current admin own row', async () => {
    await renderCard();

    expect(buttonsIn(rowOf('boss'))).toEqual([]);
    expect(buttonsIn(rowOf('newbie'))).toEqual(['Duyệt', 'Đổi quyền']);
  });

  it('Duyệt sends status active and reloads the list', async () => {
    const calls = await renderCard({ [patchRoute('u2')]: { status: 200, body: { ...PENDING, status: 'active' } } });

    fireEvent.click(within(rowOf('newbie')).getByRole('button', { name: 'Duyệt' }));

    await waitFor(() => expect(calls.filter((c) => c.url === usersPath(1)).length).toBe(2));
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch.url).toBe(userPath('u2'));
    expect(JSON.parse(patch.body)).toEqual({ status: 'active' });
  });

  it('Khóa sends status disabled', async () => {
    const calls = await renderCard({ [patchRoute('u3')]: { status: 200, body: { ...ACTIVE, status: 'disabled' } } });

    fireEvent.click(within(rowOf('ops')).getByRole('button', { name: 'Khóa' }));

    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === 'PATCH').body)).toEqual({ status: 'disabled' });
  });

  it('Đổi quyền sends the other role', async () => {
    const calls = await renderCard({ [patchRoute('u3')]: { status: 200, body: { ...ACTIVE, role: 'admin' } } });

    fireEvent.click(within(rowOf('ops')).getByRole('button', { name: 'Đổi quyền' }));

    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === 'PATCH').body)).toEqual({ role: 'admin' });
  });

  it('a 409 on another admin shows the last-admin text, not the server text', async () => {
    await renderCard({ [patchRoute('u4')]: { status: 409, body: { message: 'server conflict text' } } });

    fireEvent.click(within(rowOf('old')).getByRole('button', { name: 'Đổi quyền' }));

    expect(await screen.findByText(LAST_ADMIN_TEXT)).toHaveAttribute('role', 'alert');
    expect(screen.queryByText('server conflict text')).toBeNull();
  });

  it('a 404 shows a fixed text and reloads the list', async () => {
    const calls = await renderCard({ [patchRoute('u3')]: { status: 404, body: { message: 'Không tìm thấy' } } });

    fireEvent.click(within(rowOf('ops')).getByRole('button', { name: 'Khóa' }));

    expect(await screen.findByText(USER_NOT_FOUND_TEXT)).toBeInTheDocument();
    await waitFor(() => expect(calls.filter((c) => c.url === usersPath(1)).length).toBe(2));
  });

  it('a 5xx on an action shows a generic text without the server message', async () => {
    await renderCard({ [patchRoute('u3')]: { status: 500, body: { message: 'MongoServerError: boom' } } });

    fireEvent.click(within(rowOf('ops')).getByRole('button', { name: 'Khóa' }));

    expect(await screen.findByText(ACTION_FAILED_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/MongoServerError/)).toBeNull();
  });

  it('shows a generic error when the list fails to load', async () => {
    setup({ [listRoute(1)]: { status: 500, body: { message: 'MongoServerError: boom' } } });

    render(<UserManagementCard />);

    expect(await screen.findByText(USERS_ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/MongoServerError/)).toBeNull();
  });

  it('requests the next page with Sau', async () => {
    const calls = await renderCard({
      [listRoute(1)]: { status: 200, body: pageBody(1, 15) },
      [listRoute(2)]: { status: 200, body: pageBody(2, 15, [ACTIVE]) },
    });

    fireEvent.click(screen.getByRole('button', { name: NEXT_TEXT }));

    await screen.findByText('Trang 2/2');
    expect(calls.map((c) => c.url)).toEqual([usersPath(1), usersPath(2)]);
  });
});

describe('create user form', () => {
  it('posts username, password and role, then shows success and reloads page 1', async () => {
    const calls = await renderCard({ [`POST ${USERS_PATH}`]: { status: 201, body: { ...ACTIVE, id: 'u9' } } });
    const user = userEvent.setup();

    await fillCreate(user, { role: 'admin' });

    expect(await screen.findByText(USER_CREATED_TEXT)).toHaveAttribute('role', 'status');
    const post = calls.find((c) => c.method === 'POST');
    expect(JSON.parse(post.body)).toEqual({ username: 'tech01', password: 'password1', role: 'admin' });
    await waitFor(() => expect(calls.filter((c) => c.url === usersPath(1)).length).toBe(2));
    expect(byId('newUsername')).toHaveValue('');
  });

  it('shows field errors and sends nothing when the input is invalid', async () => {
    const calls = await renderCard();
    const user = userEvent.setup();

    await fillCreate(user, { username: 'ab', password: '123' });

    expect(byId('newUsernameError')).toHaveTextContent('Tên đăng nhập phải từ 3 đến 32 ký tự');
    expect(byId('newPasswordError')).toHaveTextContent('Mật khẩu phải có ít nhất 8 ký tự');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('maps a 409 duplicate to a fixed text', async () => {
    await renderCard({ [`POST ${USERS_PATH}`]: { status: 409, body: { message: 'Tài khoản đã tồn tại' } } });
    const user = userEvent.setup();

    await fillCreate(user);

    expect(await screen.findByText(DUPLICATE_USER_TEXT)).toHaveAttribute('role', 'alert');
  });

  it('shows a generic text without the server message on 5xx', async () => {
    await renderCard({ [`POST ${USERS_PATH}`]: { status: 500, body: { message: 'MongoServerError: boom' } } });
    const user = userEvent.setup();

    await fillCreate(user);

    expect(await screen.findByText(ACTION_FAILED_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(/MongoServerError/)).toBeNull();
  });
});

describe('conflict text without a known session user', () => {
  it('a 409 shows the combined self-change and last-admin text', async () => {
    window.localStorage.setItem('token', 't');
    window.localStorage.setItem('role', 'admin');
    installFetch({
      [listRoute(1)]: { status: 200, body: pageBody(1, 1, [ME]) },
      [patchRoute(SELF_ID)]: { status: 409, body: { message: 'x' } },
    });
    render(<UserManagementCard />);
    await screen.findByRole('table');

    fireEvent.click(within(rowOf('boss')).getByRole('button', { name: 'Khóa' }));

    expect(await screen.findByText(CONFLICT_TEXT)).toBeInTheDocument();
  });
});

describe('user management page', () => {
  function renderDashboard(role, hash = '#/users') {
    window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: 'rack01/telemetry' };
    installFetch({ [listRoute(1)]: { status: 200, body: pageBody(1, ALL.length) } });
    renderApp({ storage: { token: 't', role }, hash });
  }

  it('is shown to admin on its own page /users without the overview widgets', async () => {
    renderDashboard('admin');

    await waitFor(() => expect(byId('usersCard')).not.toBeNull());
    expect(byId('statusStrip')).toBeNull();
  });

  it('is not on the overview page for admin', () => {
    renderDashboard('admin', '#/');

    expect(byId('usersCard')).toBeNull();
  });

  it('is hidden for the user role', () => {
    renderDashboard('user');

    expect(byId('usersCard')).toBeNull();
  });
});

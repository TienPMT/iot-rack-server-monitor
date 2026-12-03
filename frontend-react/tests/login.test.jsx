import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';

function setup(routes, opts) {
  const calls = installFetch(routes);
  renderApp(opts);
  return { calls, user: userEvent.setup() };
}

async function fillLogin(user, username = 'u', password = 'p') {
  await user.type(document.getElementById('loginUsername'), username);
  await user.type(document.getElementById('loginPassword'), password);
  await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
}

const errorBox = () => document.querySelector('.alert-danger');

describe('login page', () => {
  it('no token at #/ shows login page', async () => {
    setup({});
    expect(await screen.findByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/login');
  });

  it('login success stores token and role and goes to dashboard', async () => {
    const { calls, user } = setup(
      { 'POST /api/login': { status: 200, body: { token: 'abc', role: 'admin' } } },
      { hash: '#/login' }
    );
    await fillLogin(user, 'bob', 'secret');
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(localStorage.getItem('token')).toBe('abc');
    expect(localStorage.getItem('role')).toBe('admin');
    const call = calls.find((c) => c.url === '/api/login');
    expect(call.method).toBe('POST');
    expect(JSON.parse(call.body)).toEqual({ username: 'bob', password: 'secret' });
    expect(await screen.findByText('Giám sát Tủ Rack Server - Node 01')).toBeInTheDocument();
  });

  it('login 400 shows backend message', async () => {
    const { user } = setup(
      { 'POST /api/login': { status: 400, body: { message: 'Sai tài khoản hoặc mật khẩu' } } },
      { hash: '#/login' }
    );
    await fillLogin(user);
    await waitFor(() => expect(errorBox()).toHaveTextContent('Sai tài khoản hoặc mật khẩu'));
    expect(localStorage.getItem('token')).toBeNull();
    expect(window.location.hash).toBe('#/login');
  });

  it('login 401 shows backend message', async () => {
    const { user } = setup(
      { 'POST /api/login': { status: 401, body: { message: 'Mật khẩu sai nha' } } },
      { hash: '#/login' }
    );
    await fillLogin(user);
    await waitFor(() => expect(errorBox()).toHaveTextContent('Mật khẩu sai nha'));
  });

  it('login error without message falls back to default', async () => {
    const { user } = setup({ 'POST /api/login': { status: 401, body: {} } }, { hash: '#/login' });
    await fillLogin(user);
    await waitFor(() => expect(errorBox().textContent).toBe('Sai tài khoản hoặc mật khẩu'));
  });

  it('login 429 shows rate-limit message', async () => {
    const { user } = setup(
      { 'POST /api/login': { status: 429, body: { message: 'Too many' } } },
      { hash: '#/login' }
    );
    await fillLogin(user);
    await waitFor(() =>
      expect(errorBox().textContent).toBe('Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.')
    );
  });

  it('network error shows Không thể kết nối đến máy chủ', async () => {
    const { user } = setup({ 'POST /api/login': { reject: true } }, { hash: '#/login' });
    await fillLogin(user);
    await waitFor(() => expect(errorBox().textContent).toBe('Không thể kết nối đến máy chủ'));
  });

  it('already logged in visiting #/login goes to #/', async () => {
    setup({}, { storage: { token: 't', role: 'user' }, hash: '#/login' });
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(screen.queryByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).not.toBeInTheDocument();
  });

  it('toggle links switch between login and register', async () => {
    const { user } = setup({}, { hash: '#/login' });
    await user.click(screen.getByText('Chưa có tài khoản? Đăng ký tại đây'));
    expect(screen.getByRole('heading', { name: 'Tạo Tài Khoản Mới' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).not.toBeInTheDocument();
    await user.click(screen.getByText('Quay lại Đăng nhập'));
    expect(screen.getByRole('heading', { name: 'Đăng Nhập Hệ Thống' })).toBeInTheDocument();
  });

  it('register sends role user and shows the waiting-for-approval message', async () => {
    const { calls, user } = setup(
      { 'POST /api/register': { status: 201, body: { message: 'ok', status: 'pending' } } },
      { hash: '#/login' }
    );
    await user.click(screen.getByText('Chưa có tài khoản? Đăng ký tại đây'));
    await user.type(document.getElementById('regUsername'), 'newbie');
    await user.type(document.getElementById('regPassword'), 'password1');
    await user.type(document.getElementById('regConfirm'), 'password1');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    const msg = await screen.findByText('Đã gửi đăng ký, chờ quản trị viên duyệt');
    expect(msg).toHaveClass('alert-success');
    const call = calls.find((c) => c.url === '/api/register');
    expect(JSON.parse(call.body)).toEqual({ username: 'newbie', password: 'password1', role: 'user' });
  });

  it('register success does not log in and keeps the register view', async () => {
    const { calls, user } = setup(
      { 'POST /api/register': { status: 201, body: { message: 'ok', status: 'pending' } } },
      { hash: '#/login' }
    );
    await user.click(screen.getByText('Chưa có tài khoản? Đăng ký tại đây'));
    await user.type(document.getElementById('regUsername'), 'newbie');
    await user.type(document.getElementById('regPassword'), 'password1');
    await user.type(document.getElementById('regConfirm'), 'password1');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await screen.findByText('Đã gửi đăng ký, chờ quản trị viên duyệt');

    expect(localStorage.getItem('token')).toBeNull();
    expect(calls.some((c) => c.url === '/api/login')).toBe(false);
    expect(window.location.hash).toBe('#/login');
    expect(screen.getByRole('heading', { name: 'Tạo Tài Khoản Mới' })).toBeInTheDocument();
    expect(document.getElementById('regUsername')).toHaveValue('');
    expect(document.getElementById('regPassword')).toHaveValue('');
  });

  it.each([
    ['pending', 'Tài khoản đang chờ quản trị viên duyệt'],
    ['disabled', 'Tài khoản đã bị khóa'],
  ])('login 403 %s shows a fixed text and stores no session', async (status, text) => {
    const { user } = setup(
      { 'POST /api/login': { status: 403, body: { message: 'server text', status } } },
      { hash: '#/login' }
    );
    await fillLogin(user);
    await waitFor(() => expect(errorBox().textContent).toBe(text));
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('register failure shows backend message', async () => {
    const { user } = setup(
      { 'POST /api/register': { status: 400, body: { message: 'Tên đã tồn tại' } } },
      { hash: '#/login' }
    );
    await user.click(screen.getByText('Chưa có tài khoản? Đăng ký tại đây'));
    await user.type(document.getElementById('regUsername'), 'xyz');
    await user.type(document.getElementById('regPassword'), 'password1');
    await user.type(document.getElementById('regConfirm'), 'password1');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    const msg = await screen.findByText('Tên đã tồn tại');
    expect(msg).toHaveClass('alert-danger');
  });
});

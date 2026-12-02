import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';

function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function setup(routes) {
  const calls = installFetch(routes);
  renderApp({ hash: '#/login' });
  return { calls, user: userEvent.setup() };
}

const $ = (id) => document.getElementById(id);
const countCalls = (calls, url) => calls.filter((c) => c.url === url).length;

async function openRegister(user) {
  await user.click(screen.getByText('Chưa có tài khoản? Đăng ký tại đây'));
}

async function fillRegister(user, username, password, confirm = password) {
  if (username) await user.type($('regUsername'), username);
  if (password) await user.type($('regPassword'), password);
  if (confirm) await user.type($('regConfirm'), confirm);
}

describe('login validation and busy state', () => {
  it('login double click sends one request and shows "Đang xử lý..."', async () => {
    const d = deferred();
    const { calls, user } = setup({ 'POST /api/login': () => d.promise });
    await user.type($('loginUsername'), 'u');
    await user.type($('loginPassword'), 'p');
    const btn = screen.getByRole('button', { name: 'Đăng Nhập' });
    await user.dblClick(btn);
    expect(countCalls(calls, '/api/login')).toBe(1);
    const busyBtn = screen.getByRole('button', { name: 'Đang xử lý...' });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute('aria-busy', 'true');
    d.resolve({ status: 401, body: { message: 'Sai' } });
    const again = await screen.findByRole('button', { name: 'Đăng Nhập' });
    await waitFor(() => expect(again).toBeEnabled());
  });

  it('register double click sends one request; success not overwritten', async () => {
    const d = deferred();
    const { calls, user } = setup({ 'POST /api/register': () => d.promise });
    await openRegister(user);
    await fillRegister(user, 'abc', '12345678');
    await user.dblClick(screen.getByRole('button', { name: 'Đăng Ký' }));
    expect(countCalls(calls, '/api/register')).toBe(1);
    d.resolve({ status: 201, body: { message: 'ok' } });
    await waitFor(() => expect($('registerMsg')).toHaveTextContent(/^Đăng ký thành công!/));
    expect(screen.getByRole('button', { name: 'Đang xử lý...' })).toBeDisabled();
  });

  it('login empty fields show inline errors, no request', async () => {
    const { calls, user } = setup({});
    await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
    expect(await screen.findByText('Vui lòng nhập tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập mật khẩu')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('login short password is still sent', async () => {
    const { calls, user } = setup({ 'POST /api/login': { status: 401, body: {} } });
    await user.type($('loginUsername'), 'admin');
    await user.type($('loginPassword'), 'pw');
    await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
    await waitFor(() => expect(countCalls(calls, '/api/login')).toBe(1));
  });

  it.each([
    ['2 char username', 'ab', '12345678', 'regUsernameError', 'regUsername'],
    ['33 char username', 'a'.repeat(33), '12345678', 'regUsernameError', 'regUsername'],
    ['7 char password', 'abc', '1234567', 'regPasswordError', 'regPassword'],
  ])('register invalid %s shows error under input, no request', async (_n, username, password, errId, inputId) => {
    const { calls, user } = setup({});
    await openRegister(user);
    await fillRegister(user, username, password);
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await waitFor(() => expect($(errId)).toBeInTheDocument());
    expect($(errId).textContent).not.toBe('');
    expect($(inputId)).toHaveAttribute('aria-invalid', 'true');
    expect($(inputId)).toHaveAttribute('aria-describedby', errId);
    expect(calls).toHaveLength(0);
  });

  it('register confirm mismatch blocks submit', async () => {
    const { calls, user } = setup({});
    await openRegister(user);
    await fillRegister(user, 'abc', '12345678', '12345679');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await waitFor(() => expect($('regConfirmError')).toHaveTextContent('Mật khẩu nhập lại không khớp'));
    expect(calls).toHaveLength(0);
  });

  it('register valid sends username/password/role only', async () => {
    const { calls, user } = setup({ 'POST /api/register': { status: 201, body: {} } });
    await openRegister(user);
    await fillRegister(user, 'abc', '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await waitFor(() => expect(countCalls(calls, '/api/register')).toBe(1));
    const call = calls.find((c) => c.url === '/api/register');
    expect(JSON.parse(call.body)).toEqual({ username: 'abc', password: '12345678', role: 'user' });
  });

  it.each([
    ['600', 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.'],
    ['61', 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 2 phút.'],
    [undefined, 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.'],
  ])('429 uses Retry-After minutes (%s)', async (header, expected) => {
    const route = { status: 429, body: { message: 'Too many' } };
    if (header !== undefined) route.headers = { 'Retry-After': header };
    const { user } = setup({ 'POST /api/login': route });
    await user.type($('loginUsername'), 'u');
    await user.type($('loginPassword'), 'p');
    await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
    await waitFor(() => expect($('loginError').textContent).toBe(expected));
  });

  it('error boxes have role=alert, success has role=status', async () => {
    const { user } = setup({
      'POST /api/login': { status: 401, body: { message: 'Sai' } },
      'POST /api/register': { status: 201, body: {} },
    });
    await user.type($('loginUsername'), 'u');
    await user.type($('loginPassword'), 'p');
    await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
    await waitFor(() => expect($('loginError')).toHaveAttribute('role', 'alert'));
    await openRegister(user);
    await fillRegister(user, 'abc', '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await waitFor(() => expect($('registerMsg')).toHaveAttribute('role', 'status'));
  });

  it('register error box has role=alert', async () => {
    const { user } = setup({ 'POST /api/register': { status: 400, body: { message: 'Tên đã tồn tại' } } });
    await openRegister(user);
    await fillRegister(user, 'abc', '12345678');
    await user.click(screen.getByRole('button', { name: 'Đăng Ký' }));
    await waitFor(() => expect($('registerMsg')).toHaveAttribute('role', 'alert'));
  });

  it('network error re-enables the button', async () => {
    const { user } = setup({ 'POST /api/login': { reject: true } });
    await user.type($('loginUsername'), 'u');
    await user.type($('loginPassword'), 'p');
    await user.click(screen.getByRole('button', { name: 'Đăng Nhập' }));
    await waitFor(() => expect($('loginError')).toHaveTextContent('Không thể kết nối đến máy chủ'));
    expect(screen.getByRole('button', { name: 'Đăng Nhập' })).toBeEnabled();
  });
});

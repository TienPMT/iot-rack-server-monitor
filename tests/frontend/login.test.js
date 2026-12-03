const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

function load(opts = {}) {
  return loadPage({ page: 'login.html', scripts: ['api.js', 'login.js'], config: null, ...opts });
}

function submitLogin(page, username = 'u', password = 'p') {
  const { document, window } = page;
  document.getElementById('loginUsername').value = username;
  document.getElementById('loginPassword').value = password;
  document
    .getElementById('loginForm')
    .dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
}

function errorBox(page) {
  return page.document.getElementById('loginError');
}

test('login success stores token and role and goes to index.html', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/login': { status: 200, body: { token: 'abc', role: 'admin' } } },
  });
  try {
    submitLogin(page, 'bob', 'secret');
    await page.flush();
    assert.strictEqual(page.window.localStorage.getItem('token'), 'abc');
    assert.strictEqual(page.window.localStorage.getItem('role'), 'admin');
    assert.deepStrictEqual(page.navigations, ['index.html']);
    const call = page.fetchCalls.find((c) => c.url === '/api/login');
    assert.strictEqual(call.method, 'POST');
    assert.deepStrictEqual(JSON.parse(call.body), { username: 'bob', password: 'secret' });
  } finally {
    page.close();
  }
});

test('login 401 shows backend message', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/login': { status: 401, body: { message: 'Mật khẩu sai nha' } } },
  });
  try {
    submitLogin(page);
    await page.flush();
    assert.strictEqual(errorBox(page).textContent, 'Mật khẩu sai nha');
    assert.ok(!errorBox(page).classList.contains('hidden'));
    assert.deepStrictEqual(page.navigations, []);
    assert.strictEqual(page.window.localStorage.getItem('token'), null);
  } finally {
    page.close();
  }
});

test('login 401 without message falls back to default', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/login': { status: 401, body: {} } },
  });
  try {
    submitLogin(page);
    await page.flush();
    assert.strictEqual(errorBox(page).textContent, 'Sai tài khoản hoặc mật khẩu');
  } finally {
    page.close();
  }
});

test('login 429 shows rate-limit message', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/login': { status: 429, body: { message: 'Too many' } } },
  });
  try {
    submitLogin(page);
    await page.flush();
    assert.strictEqual(
      errorBox(page).textContent,
      'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.'
    );
    assert.ok(!errorBox(page).classList.contains('hidden'));
  } finally {
    page.close();
  }
});

test('login network error shows Không thể kết nối đến máy chủ', async () => {
  const page = load();
  try {
    page.window.fetch = async () => {
      throw new Error('network down');
    };
    submitLogin(page);
    await page.flush();
    assert.strictEqual(errorBox(page).textContent, 'Không thể kết nối đến máy chủ');
    assert.ok(!errorBox(page).classList.contains('hidden'));
  } finally {
    page.close();
  }
});

test('already logged in visiting login.html goes to index.html', () => {
  const page = load({ storage: { token: 't', role: 'user' } });
  try {
    assert.deepStrictEqual(page.navigations, ['index.html']);
  } finally {
    page.close();
  }
});

test('not logged in visiting login.html does not navigate', () => {
  const page = load();
  try {
    assert.deepStrictEqual(page.navigations, []);
  } finally {
    page.close();
  }
});

test('toggle links switch between login and register boxes', () => {
  const page = load();
  try {
    const { document } = page;
    document.getElementById('showRegister').click();
    assert.ok(document.getElementById('loginBox').classList.contains('hidden'));
    assert.ok(!document.getElementById('registerBox').classList.contains('hidden'));
    document.getElementById('showLogin').click();
    assert.ok(!document.getElementById('loginBox').classList.contains('hidden'));
    assert.ok(document.getElementById('registerBox').classList.contains('hidden'));
  } finally {
    page.close();
  }
});

test('register sends role user and shows success', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/register': { status: 201, body: { message: 'ok' } } },
  });
  try {
    const { document, window } = page;
    document.getElementById('regUsername').value = 'newbie';
    document.getElementById('regPassword').value = 'pw';
    document
      .getElementById('registerForm')
      .dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    await page.flush();
    const call = page.fetchCalls.find((c) => c.url === '/api/register');
    assert.deepStrictEqual(JSON.parse(call.body), {
      username: 'newbie',
      password: 'pw',
      role: 'user',
    });
    const msg = document.getElementById('registerMsg');
    assert.ok(msg.classList.contains('alert-success'));
    assert.match(msg.textContent, /chờ quản trị viên duyệt/);
  } finally {
    page.close();
  }
});

test('register failure shows backend message', async () => {
  const page = load({
    fetchRoutes: { 'POST /api/register': { status: 400, body: { message: 'Tên đã tồn tại' } } },
  });
  try {
    const { document, window } = page;
    document.getElementById('regUsername').value = 'x';
    document.getElementById('regPassword').value = 'y';
    document
      .getElementById('registerForm')
      .dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    await page.flush();
    const msg = document.getElementById('registerMsg');
    assert.ok(msg.classList.contains('alert-danger'));
    assert.strictEqual(msg.textContent, 'Tên đã tồn tại');
  } finally {
    page.close();
  }
});

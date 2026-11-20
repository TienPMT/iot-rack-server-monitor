const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('./helpers/loadPage');

function load(opts = {}) {
  return loadPage({ scripts: ['api.js'], ...opts });
}

test('sends Bearer token', async () => {
  const p = load({
    storage: { token: 'abc', role: 'admin' },
    fetchRoutes: { 'GET /api/device/status': { status: 200, body: { ok: 1 } } },
  });
  const res = await p.window.RackApi.apiFetch('/api/device/status');
  assert.equal(res.status, 200);
  assert.equal(res.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(res.data)), { ok: 1 });
  assert.equal(p.fetchCalls[0].headers.Authorization, 'Bearer abc');
  p.close();
});

test('sends JSON body for PUT', async () => {
  const p = load({
    storage: { token: 'abc' },
    fetchRoutes: { 'PUT /api/x': { status: 200, body: { saved: true } } },
  });
  const res = await p.window.RackApi.apiFetch('/api/x', { method: 'PUT', body: { a: 1 } });
  assert.equal(res.ok, true);
  const call = p.fetchCalls[0];
  assert.equal(call.method, 'PUT');
  assert.equal(call.headers['Content-Type'], 'application/json');
  assert.equal(call.body, JSON.stringify({ a: 1 }));
  p.close();
});

test('apiFetch 401 clears token and navigates', async () => {
  const p = load({
    storage: { token: 'abc', role: 'user' },
    fetchRoutes: { 'GET /api/x': { status: 401, body: { error: 'no' } } },
  });
  const res = await p.window.RackApi.apiFetch('/api/x');
  assert.equal(res.status, 401);
  assert.equal(res.ok, false);
  assert.deepEqual(JSON.parse(JSON.stringify(res.data)), { error: 'no' });
  assert.equal(p.window.localStorage.getItem('token'), null);
  assert.equal(p.window.localStorage.getItem('role'), null);
  assert.deepEqual([...p.navigations], ['login.html']);
  p.close();
});

test('network error resolves status 0', async () => {
  const p = load({
    storage: { token: 'abc' },
    fetchRoutes: { 'GET /api/x': () => { throw new TypeError('Failed to fetch'); } },
  });
  const res = await p.window.RackApi.apiFetch('/api/x');
  assert.deepEqual({ status: res.status, ok: res.ok, data: res.data }, { status: 0, ok: false, data: null });
  p.close();
});

test('requireLogin without token navigates', () => {
  const p = load();
  assert.equal(p.window.RackApi.requireLogin(), false);
  assert.deepEqual([...p.navigations], ['login.html']);
  p.close();
});

test('requireLogin with token returns true', () => {
  const p = load({ storage: { token: 'abc', role: 'admin' } });
  assert.equal(p.window.RackApi.requireLogin(), true);
  assert.equal(p.window.RackApi.getRole(), 'admin');
  assert.equal(p.window.RackApi.getToken(), 'abc');
  assert.deepEqual([...p.navigations], []);
  p.close();
});

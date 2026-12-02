import { describe, it, expect, beforeEach, vi } from 'vitest';
import { apiFetch } from '../src/lib/apiFetch.js';
import { getRole, getToken, setSession, clearSession } from '../src/lib/session.js';

function mockFetch(impl) {
  const fn = vi.fn(impl);
  window.fetch = fn;
  return fn;
}

function response(status, text) {
  return { status, ok: status >= 200 && status < 300, text: async () => text };
}

describe('apiFetch', () => {
  beforeEach(() => {
    window.fetch = undefined;
  });

  it('sends Bearer token', async () => {
    localStorage.setItem('token', 't');
    const f = mockFetch(async () => response(200, JSON.stringify({ ok: 1 })));
    const res = await apiFetch('/api/rules');
    expect(res).toEqual({ status: 200, ok: true, data: { ok: 1 } });
    const [path, init] = f.mock.calls[0];
    expect(path).toBe('/api/rules');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer t');
  });

  it('sends JSON body for PUT', async () => {
    localStorage.setItem('token', 't');
    const f = mockFetch(async () => response(200, JSON.stringify({ saved: true })));
    const res = await apiFetch('/x', { method: 'PUT', body: { a: 1 } });
    expect(res.ok).toBe(true);
    const init = f.mock.calls[0][1];
    expect(init.method).toBe('PUT');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"a":1}');
  });

  it('parses JSON and empty body', async () => {
    mockFetch(async () => response(200, ''));
    expect((await apiFetch('/x')).data).toBeNull();
    mockFetch(async () => response(200, 'not json'));
    expect((await apiFetch('/x')).data).toBeNull();
  });

  it('401 clears token and role and goes to #/login', async () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('role', 'user');
    mockFetch(async () => response(401, JSON.stringify({ error: 'no' })));
    const res = await apiFetch('/api/x');
    expect(res.status).toBe(401);
    expect(res.ok).toBe(false);
    expect(res.data).toEqual({ error: 'no' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('role')).toBeNull();
    expect(window.location.hash).toBe('#/login');
  });

  it('network error resolves status 0', async () => {
    localStorage.setItem('token', 't');
    mockFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const res = await apiFetch('/api/x');
    expect(res).toEqual({ status: 0, ok: false, data: null });
  });
});

describe('session', () => {
  it('getRole only accepts admin|user', () => {
    localStorage.setItem('role', 'root');
    expect(getRole()).toBeNull();
    localStorage.setItem('role', 'admin');
    expect(getRole()).toBe('admin');
    localStorage.setItem('role', 'user');
    expect(getRole()).toBe('user');
  });

  it('setSession / getToken / clearSession use token and role keys', () => {
    setSession('abc', 'admin');
    expect(localStorage.getItem('token')).toBe('abc');
    expect(localStorage.getItem('role')).toBe('admin');
    expect(getToken()).toBe('abc');
    clearSession();
    expect(getToken()).toBeNull();
    expect(getRole()).toBeNull();
  });
});

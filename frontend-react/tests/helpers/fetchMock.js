import { vi } from 'vitest';

// routes: { 'METHOD /url': {status, body, headers?} | {reject:true} | (init) => Promise<{status, body, headers?}> }
export function installFetch(routes = {}) {
  const calls = [];
  window.fetch = vi.fn(async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    calls.push({ method, url, body: init.body, headers: init.headers });
    let route = routes[`${method} ${url}`];
    if (typeof route === 'function') route = await route(init);
    if (!route) route = { status: 404, body: null };
    if (route.reject) throw new Error('network down');
    const { status, body, headers = {} } = route;
    const lower = {};
    for (const [k, v] of Object.entries(headers)) lower[k.toLowerCase()] = String(v);
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: { get: (n) => lower[String(n).toLowerCase()] ?? null },
      text: async () => (body === undefined ? '' : JSON.stringify(body)),
      json: async () => body,
    };
  });
  return calls;
}

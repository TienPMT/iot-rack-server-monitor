import { vi } from 'vitest';

// routes: { 'METHOD /url': {status, body} | {reject:true} | (init) => Promise<{status, body}> }
export function installFetch(routes = {}) {
  const calls = [];
  window.fetch = vi.fn(async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    calls.push({ method, url, body: init.body });
    let route = routes[`${method} ${url}`];
    if (typeof route === 'function') route = await route(init);
    if (!route) route = { status: 404, body: null };
    if (route.reject) throw new Error('network down');
    const { status, body } = route;
    return {
      status,
      ok: status >= 200 && status < 300,
      text: async () => (body === undefined ? '' : JSON.stringify(body)),
      json: async () => body,
    };
  });
  return calls;
}

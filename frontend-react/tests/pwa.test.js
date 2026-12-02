import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerServiceWorker } from '../src/lib/pwa.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...p) => path.join(root, 'public', ...p);

describe('manifest', () => {
  const manifest = () => JSON.parse(readFileSync(pub('manifest.webmanifest'), 'utf8'));

  it('manifest is valid', () => {
    const m = manifest();
    expect(m.name).toBe('Giám sát Tủ Rack Server');
    expect(m.short_name).toBe('Rack Monitor');
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.theme_color).toBe('#171717');
    expect(m.lang).toBe('vi');
    const find = (sizes, purpose) =>
      m.icons.find((i) => i.sizes === sizes && i.type === 'image/png' && (purpose ? i.purpose === purpose : !i.purpose || i.purpose === 'any'));
    expect(find('192x192')).toBeTruthy();
    expect(find('512x512')).toBeTruthy();
    expect(find('512x512', 'maskable')).toBeTruthy();
    for (const i of m.icons) expect(existsSync(pub(i.src))).toBe(true);
  });
});

describe('png icons', () => {
  const size = (f) => {
    const b = readFileSync(pub('icons', f));
    expect(b.subarray(1, 4).toString()).toBe('PNG');
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  it('png icons have right size', () => {
    expect(size('icon-192.png')).toEqual([192, 192]);
    expect(size('icon-512.png')).toEqual([512, 512]);
    expect(size('icon-maskable-512.png')).toEqual([512, 512]);
  });
  it('svg icon exists', () => {
    const svg = readFileSync(pub('icons', 'icon.svg'), 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).toContain('#171717');
    expect(svg).toContain('#ffffff');
    expect(svg).toContain('#2563eb');
    expect(svg).not.toMatch(/#1d3f8f|#f2c200/i);
  });
});

const ORIGIN = 'https://rack.example';
function loadSw({ cacheKeys = [], cachedUrls = {}, fetchImpl } = {}) {
  const handlers = {};
  const store = { match: vi.fn(async (req) => cachedUrls[req.url]), put: vi.fn(async () => {}) };
  const caches = {
    open: vi.fn(async () => store),
    keys: vi.fn(async () => cacheKeys),
    delete: vi.fn(async () => true),
  };
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
    location: { origin: ORIGIN },
  };
  const fetchFn = fetchImpl ?? vi.fn(async () => ({ ok: true, clone() { return this; } }));
  const ctx = vm.createContext({ self, caches, fetch: fetchFn, URL, Promise });
  vm.runInContext(readFileSync(pub('sw.js'), 'utf8'), ctx);
  return { handlers, caches, store, self, fetchFn };
}
function fetchEvent(url, { method = 'GET', mode = 'cors' } = {}) {
  return { request: { url, method, mode }, respondWith: vi.fn() };
}

describe('sw.js', () => {
  it('sw.js caches only static', () => {
    const { handlers } = loadSw();
    const ignored = [
      [`${ORIGIN}/api/history`],
      [`${ORIGIN}/api/metrics/latency?range=24h`],
      [`${ORIGIN}/config.js`],
      [`${ORIGIN}/`],
      [`${ORIGIN}/index.html`],
      [`${ORIGIN}/assets/index-abc.js`, { mode: 'navigate' }],
      [`${ORIGIN}/assets/x.js`, { method: 'POST' }],
      ['https://other.host/assets/x.js'],
      [`${ORIGIN}/sw.js`],
      [`${ORIGIN}/manifest.webmanifest`],
    ];
    for (const [url, opts] of ignored) {
      const e = fetchEvent(url, opts);
      handlers.fetch(e);
      expect(e.respondWith, `${url} ${JSON.stringify(opts)}`).not.toHaveBeenCalled();
    }
    for (const url of [`${ORIGIN}/assets/index-abc.js`, `${ORIGIN}/assets/x.css`, `${ORIGIN}/icons/icon-192.png`]) {
      const e = fetchEvent(url);
      handlers.fetch(e);
      expect(e.respondWith, url).toHaveBeenCalledTimes(1);
    }
  });

  it('serves from cache first, otherwise fetches and stores', async () => {
    const url = `${ORIGIN}/assets/a.js`;
    const hit = { ok: true, tag: 'cached' };
    const a = loadSw({ cachedUrls: { [url]: hit } });
    const e1 = fetchEvent(url);
    a.handlers.fetch(e1);
    expect(await e1.respondWith.mock.calls[0][0]).toBe(hit);
    expect(a.fetchFn).not.toHaveBeenCalled();

    const b = loadSw();
    const e2 = fetchEvent(url);
    b.handlers.fetch(e2);
    await e2.respondWith.mock.calls[0][0];
    expect(b.fetchFn).toHaveBeenCalledTimes(1);
    expect(b.store.put).toHaveBeenCalledTimes(1);
  });

  it('does not store failed responses', async () => {
    const bad = { ok: false, clone() { return this; } };
    const { handlers, store } = loadSw({ fetchImpl: vi.fn(async () => bad) });
    const e = fetchEvent(`${ORIGIN}/assets/a.js`);
    handlers.fetch(e);
    expect(await e.respondWith.mock.calls[0][0]).toBe(bad);
    expect(store.put).not.toHaveBeenCalled();
  });

  it('install skips waiting', () => {
    const { handlers, self } = loadSw();
    handlers.install({ waitUntil: vi.fn() });
    expect(self.skipWaiting).toHaveBeenCalled();
  });

  it('sw activate deletes old caches, including v1 with the old icons', async () => {
    const { handlers, caches, self } = loadSw({ cacheKeys: ['rack-static-v0', 'rack-static-v1', 'rack-static-v2'] });
    let p;
    handlers.activate({ waitUntil: (x) => { p = x; } });
    await p;
    expect(caches.delete).toHaveBeenCalledTimes(2);
    expect(caches.delete).toHaveBeenCalledWith('rack-static-v0');
    expect(caches.delete).toHaveBeenCalledWith('rack-static-v1');
    expect(self.clients.claim).toHaveBeenCalled();
  });
});

describe('registerServiceWorker', () => {
  const setup = (reg) => {
    const win = { addEventListener: vi.fn() };
    const nav = { serviceWorker: { register: reg } };
    return { win, nav };
  };
  const fireLoad = (win) => win.addEventListener.mock.calls.find((c) => c[0] === 'load')[1]();

  it('does nothing outside production', () => {
    const register = vi.fn();
    const { win, nav } = setup(register);
    registerServiceWorker({ nav, env: { PROD: false }, win });
    expect(win.addEventListener).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it('registers after load in production', () => {
    const register = vi.fn(async () => ({}));
    const { win, nav } = setup(register);
    registerServiceWorker({ nav, env: { PROD: true }, win });
    expect(register).not.toHaveBeenCalled();
    fireLoad(win);
    expect(register).toHaveBeenCalledWith('./sw.js', { scope: './' });
  });

  it('does not throw without serviceWorker support', () => {
    expect(() => registerServiceWorker({ nav: {}, env: { PROD: true }, win: { addEventListener: vi.fn() } })).not.toThrow();
  });

  it('does not throw when register rejects', async () => {
    const register = vi.fn(async () => { throw new Error('x'); });
    const { win, nav } = setup(register);
    registerServiceWorker({ nav, env: { PROD: true }, win });
    expect(() => fireLoad(win)).not.toThrow();
    await Promise.resolve();
  });
});

describe('index.html', () => {
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  it('index.html has manifest/theme-color/icon links', () => {
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest"');
    expect(html).toContain('<meta name="theme-color" content="#171717"');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./icons/icon.svg"');
    expect(html).toContain('<link rel="apple-touch-icon" href="./icons/icon-192.png"');
  });
  it('still loads config.js as a classic script', () => {
    expect(html).toContain('<script src="config.js"></script>');
  });
});

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const FRONTEND_DIR = path.resolve(__dirname, '..', '..', '..', 'Frontend');

const DEFAULT_CONFIG = {
  mqttUrl: 'wss://broker.emqx.io:8084/mqtt',
  mqttUsername: 'test',
  mqttPassword: 'test',
  telemetryTopic: 'rack01/telemetry',
};

function loadPage({
  page = 'index.html',
  scripts = ['api.js', 'app.js'],
  storage = {},
  fetchRoutes = {},
  config,
  scriptDir = FRONTEND_DIR,
  beforeScripts,
} = {}) {
  let html = fs.readFileSync(path.join(FRONTEND_DIR, page), 'utf8');
  // Strip every <script> tag; only files listed in `scripts` are evaluated.
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');

  const dom = new JSDOM(html, {
    url: `http://localhost/${page}`,
    runScripts: 'outside-only',
  });
  const { window } = dom;

  for (const [key, value] of Object.entries(storage)) {
    window.localStorage.setItem(key, value);
  }

  if (config !== null) {
    window.RACK_CONFIG = config === undefined ? { ...DEFAULT_CONFIG } : config;
  }

  const navigations = [];
  window.RACK_NAVIGATE = (url) => navigations.push(url);

  const fetchCalls = [];
  window.fetch = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    const urlStr = String(url);
    fetchCalls.push({ method, url: urlStr, headers: init.headers, body: init.body });

    let pathname = urlStr;
    try {
      const u = new URL(urlStr, window.location.href);
      pathname = u.pathname + u.search;
    } catch (_) { /* keep raw */ }

    let route = fetchRoutes[`${method} ${pathname}`];
    if (route === undefined) route = fetchRoutes[`${method} ${urlStr}`];
    if (route === undefined) {
      return makeResponse(404, { error: 'Not found' });
    }
    const result = typeof route === 'function' ? route(init) : route;
    return makeResponse(result.status, result.body);
  };

  function makeResponse(status, body) {
    const text = body === undefined ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
      text: async () => text,
    };
  }

  const mqtt = {
    calls: [],
    clients: [],
    connect(url, opts) {
      const handlers = {};
      const client = {
        url,
        opts,
        subscriptions: [],
        ended: false,
        on(evt, cb) {
          (handlers[evt] = handlers[evt] || []).push(cb);
          return client;
        },
        subscribe(topic) {
          client.subscriptions.push(topic);
          return client;
        },
        emit(evt, ...args) {
          (handlers[evt] || []).forEach((cb) => cb(...args));
        },
        end() {
          client.ended = true;
        },
      };
      mqtt.calls.push({ url, opts });
      mqtt.clients.push(client);
      return client;
    },
  };
  window.mqtt = mqtt;

  window.Chart = class Chart {
    constructor(ctx, cfg) {
      this.ctx = ctx;
      this.config = cfg;
      this.data = cfg && cfg.data;
      this.updateCount = 0;
    }
    update() {
      this.updateCount += 1;
    }
    destroy() {}
  };

  if (typeof beforeScripts === 'function') beforeScripts(window);

  for (const name of scripts) {
    const file = path.join(scriptDir, name);
    if (!fs.existsSync(file)) {
      throw new Error(`loadPage: script not found: ${file}`);
    }
    // Classic-script semantics: top-level let/const/class share the global lexical scope.
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file })
      .runInContext(dom.getInternalVMContext());
  }

  async function flush() {
    await new Promise((r) => window.setTimeout(r, 0));
    await new Promise((r) => window.setTimeout(r, 0));
  }

  function close() {
    window.close();
  }

  return { window, document: window.document, fetchCalls, mqtt, navigations, flush, close };
}

module.exports = { loadPage, DEFAULT_CONFIG };

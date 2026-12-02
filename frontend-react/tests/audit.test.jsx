import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { renderApp } from './helpers/renderApp.jsx';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(here, '..', 'package.json'), 'utf8'));
const all = { ...pkg.dependencies, ...pkg.devDependencies };

const atLeast = (version, min) => {
  const a = version.split('.').map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
};

// Bản vá thấp nhất cho các lỗ hổng npm audit báo (GHSA-2w69-qvjg-hvjx, GHSA-2j2x-hqr9-3h42,
// GHSA-67mh-4wv8-2f99, GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8, GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr)
const MIN_PATCHED = {
  'react-router-dom': '6.30.6',
  vite: '5.4.21',
  vitest: '2.1.9',
};

describe('dependency security', () => {
  for (const [name, min] of Object.entries(MIN_PATCHED)) {
    it(`${name} is at least ${min}`, () => {
      expect(atLeast(all[name], min), `${name}@${all[name]}`).toBe(true);
    });
  }
});

describe('router warnings', () => {
  it('rendering the app prints no React Router future-flag warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderApp({ hash: '#/login' });
    const routerWarnings = warn.mock.calls.filter((args) => String(args[0]).includes('React Router Future Flag Warning'));
    expect(routerWarnings).toEqual([]);
  });
});

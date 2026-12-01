import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = (p) => resolve(here, '..', p);

describe('scaffold', () => {
  it('every dependency version is pinned exactly', () => {
    const pkg = JSON.parse(readFileSync(root('package.json'), 'utf8'));
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(Object.keys(all).length).toBeGreaterThan(0);
    for (const [name, version] of Object.entries(all)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('index.html loads config.js as classic script before the module entry', () => {
    const html = readFileSync(root('index.html'), 'utf8');
    const cfg = html.indexOf('<script src="config.js"></script>');
    const mod = html.indexOf('type="module"');
    expect(cfg).toBeGreaterThanOrEqual(0);
    expect(mod).toBeGreaterThanOrEqual(0);
    expect(cfg).toBeLessThan(mod);
  });

  it('public/ has no config.js', () => {
    expect(existsSync(root('public/config.js'))).toBe(false);
  });
});

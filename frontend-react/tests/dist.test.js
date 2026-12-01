import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distIndex = path.join(root, 'dist', 'index.html');

describe.skipIf(!existsSync(distIndex))('committed production build (dist/)', () => {
  const html = () => readFileSync(distIndex, 'utf8');

  // Vite đưa bundle lên <head>, nhưng script type="module" luôn bị hoãn (defer) tới khi parse xong,
  // nên config.js dạng classic (không async/defer) vẫn chạy trước và RACK_CONFIG có sẵn khi app khởi động.
  it('loads config.js as a blocking classic script and the bundle as a deferred module', () => {
    const page = html();
    expect(page).toContain('<script src="config.js"></script>');
    expect(page).toMatch(/<script type="module"[^>]*src="\.\/assets\/index-[^"]+\.js"><\/script>/);
    expect(page).not.toMatch(/<script[^>]*src="config\.js"[^>]*(async|defer|type="module")/);
  });

  it('does not contain config.js', () => {
    expect(existsSync(path.join(root, 'dist', 'config.js'))).toBe(false);
  });

  it('uses relative asset paths', () => {
    expect(html()).toContain('./assets/');
  });

  it('ships the PWA files and links the manifest', () => {
    for (const f of ['sw.js', 'manifest.webmanifest', 'icons/icon-192.png']) {
      expect(existsSync(path.join(root, 'dist', f)), f).toBe(true);
    }
    expect(html()).toContain('rel="manifest"');
  });
});

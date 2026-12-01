import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { getStoredTheme } from '../src/lib/theme.js';

const ROOT = resolve(__dirname, '..');
const css = readFileSync(resolve(ROOT, 'src/styles/style.css'), 'utf8');
const main = readFileSync(resolve(ROOT, 'src/main.jsx'), 'utf8');
const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');

// Lấy khối CSS của một selector (đủ dùng cho file style.css đơn giản, không lồng).
function block(selector) {
  const i = css.indexOf(selector + ' {');
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf('}', i));
}

describe('station-board theme', () => {
  it('light is the default theme when nothing is stored', () => {
    expect(getStoredTheme()).toBe('light');
  });

  it('defines the palette as CSS variables for both themes', () => {
    for (const sel of [':root,\n[data-bs-theme="light"]', '[data-bs-theme="dark"]']) {
      const b = block(sel);
      for (const v of ['--rack-plate', '--rack-signal', '--rack-board', '--rack-ok', '--rack-warn', '--rack-crit', '--rack-surface', '--rack-border']) {
        expect(b, sel + ' ' + v).toContain(v + ':');
      }
      expect(b).toContain('--bs-body-bg:');
      expect(b).toContain('--bs-tertiary-bg-rgb:');
    }
  });

  it('light theme is enamel blue on platform grey with a signal-yellow rule', () => {
    const b = block(':root,\n[data-bs-theme="light"]');
    expect(b).toMatch(/--rack-plate:\s*#1d3f8f/);
    expect(b).toMatch(/--rack-signal:\s*#f2c200/);
    expect(b).toMatch(/--bs-body-bg:\s*#e7eaee/);
  });

  it('fonts are bundled from pinned packages (Vietnamese subset included), never a CDN', () => {
    expect(main).toContain("import '@fontsource/barlow-condensed/700.css';");
    expect(main).toContain("import '@fontsource/barlow/400.css';");
    expect(css).toMatch(/font-family:\s*'Barlow Condensed'/);
    expect(css + html).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
    const files = readdirSync(resolve(ROOT, 'node_modules/@fontsource/barlow-condensed/files'));
    expect(files.some((f) => /vietnamese-700-normal\.woff2$/.test(f))).toBe(true);
  });

  it('loads Bootstrap Icons from the pinned package (no CDN)', () => {
    expect(main).toContain("import 'bootstrap-icons/font/bootstrap-icons.min.css';");
  });
});

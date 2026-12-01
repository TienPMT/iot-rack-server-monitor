import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getStoredTheme } from '../src/lib/theme.js';

const ROOT = resolve(__dirname, '..');
const css = readFileSync(resolve(ROOT, 'src/styles/style.css'), 'utf8');
const main = readFileSync(resolve(ROOT, 'src/main.jsx'), 'utf8');

// Lấy khối CSS của một selector (đủ dùng cho file style.css đơn giản, không lồng).
function block(selector) {
  const i = css.indexOf(selector + ' {');
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf('}', i));
}

describe('IoT control-room theme', () => {
  it('dark is the default theme when nothing is stored', () => {
    expect(getStoredTheme()).toBe('dark');
  });

  it('defines the palette as CSS variables for both themes', () => {
    for (const sel of [':root,\n[data-bs-theme="light"]', '[data-bs-theme="dark"]']) {
      const b = block(sel);
      for (const v of ['--rack-accent', '--rack-ok', '--rack-warn', '--rack-crit', '--rack-surface', '--rack-border']) {
        expect(b, sel + ' ' + v).toContain(v + ':');
      }
      // Ghi đè biến Bootstrap để mọi thành phần Bootstrap theo cùng bảng màu.
      expect(b).toContain('--bs-body-bg:');
      expect(b).toContain('--bs-tertiary-bg-rgb:');
    }
  });

  it('dark theme uses a deep navy background and cyan accent', () => {
    const b = block('[data-bs-theme="dark"]');
    expect(b).toMatch(/--bs-body-bg:\s*#0b1424/);
    expect(b).toMatch(/--rack-accent:\s*#22d3ee/);
  });

  it('loads Bootstrap Icons from the pinned package (no CDN)', () => {
    expect(main).toContain("import 'bootstrap-icons/font/bootstrap-icons.min.css';");
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { getStoredTheme } from '../src/lib/theme.js';

const ROOT = resolve(__dirname, '..');
const css = readFileSync(resolve(ROOT, 'src/styles/style.css'), 'utf8').replace(/\r\n/g, '\n');
const main = readFileSync(resolve(ROOT, 'src/main.jsx'), 'utf8');
const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));

const LIGHT = ':root,\n[data-bs-theme="light"]';
const DARK = '[data-bs-theme="dark"]';

// Lấy khối CSS của một selector (đủ dùng cho file style.css đơn giản, không lồng).
function block(selector) {
  const i = css.indexOf(selector + ' {');
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf('}', i));
}

describe('Grafana / Vercel theme', () => {
  it('light is the default theme when nothing is stored', () => {
    expect(getStoredTheme()).toBe('light');
  });

  it('defines the --app-* palette as CSS variables for both themes and maps it onto Bootstrap', () => {
    for (const sel of [LIGHT, DARK]) {
      const b = block(sel);
      for (const v of [
        '--app-canvas', '--app-panel', '--app-border', '--app-text', '--app-muted', '--app-accent',
        '--app-ok', '--app-warn', '--app-crit', '--app-ok-bg', '--app-warn-bg', '--app-crit-bg',
      ]) {
        expect(b, sel + ' ' + v).toContain(v + ':');
      }
      for (const v of ['--bs-body-bg:', '--bs-body-color:', '--bs-border-color:', '--bs-tertiary-bg:', '--bs-tertiary-bg-rgb:', '--bs-primary:', '--bs-primary-rgb:', '--bs-link-color:']) {
        expect(b, sel + ' ' + v).toContain(v);
      }
    }
  });

  it('light theme: canvas #fafafa, white panels, 1px #e5e5e5 border, blue accent #2563eb', () => {
    const b = block(LIGHT);
    expect(b).toMatch(/--app-canvas:\s*#fafafa/);
    expect(b).toMatch(/--app-panel:\s*#ffffff/);
    expect(b).toMatch(/--app-border:\s*#e5e5e5/);
    expect(b).toMatch(/--app-text:\s*#171717/);
    expect(b).toMatch(/--app-muted:\s*#525252/);
    expect(b).toMatch(/--app-accent:\s*#2563eb/);
    expect(b).toMatch(/--app-ok:\s*#15803d/);
    expect(b).toMatch(/--app-warn:\s*#b45309/);
    expect(b).toMatch(/--app-crit:\s*#dc2626/);
    expect(b).toMatch(/--app-warn-bg:\s*#fef3c7/);
    expect(b).toMatch(/--app-crit-bg:\s*#fee2e2/);
    expect(b).toMatch(/--app-ok-bg:\s*#dcfce7/);
    expect(b).toMatch(/--bs-body-bg:\s*#fafafa/);
  });

  it('dark theme follows the Grafana register', () => {
    const b = block(DARK);
    expect(b).toMatch(/--app-canvas:\s*#111217/);
    expect(b).toMatch(/--app-panel:\s*#181b1f/);
    expect(b).toMatch(/--app-border:\s*#2c3235/);
    expect(b).toMatch(/--app-text:\s*#d8d9da/);
    expect(b).toMatch(/--app-muted:\s*#9fa7b3/);
    expect(b).toMatch(/--app-accent:\s*#5794f2/);
    expect(b).toMatch(/--app-ok:\s*#73bf69/);
    expect(b).toMatch(/--app-warn:\s*#ff9830/);
    expect(b).toMatch(/--app-crit:\s*#f2495c/);
  });

  it('panels: 8px radius, faint shadow in light, none in dark', () => {
    const card = block('.card');
    expect(card).toMatch(/border-radius:\s*8px/);
    expect(card).toContain('0 1px 2px rgba(0, 0, 0, 0.04)');
    expect(card).toMatch(/border:\s*1px solid var\(--app-border\)/);
    expect(css).toMatch(/\[data-bs-theme="dark"\] \.card[^{]*\{[^}]*box-shadow:\s*none/);
  });

  it('Inter is bundled from the pinned package (Vietnamese subset included), never a CDN', () => {
    for (const w of [400, 500, 600, 700]) expect(main).toContain(`import '@fontsource/inter/${w}.css';`);
    expect(css).toMatch(/font-family:\s*'Inter',\s*system-ui/);
    expect(css).toMatch(/font-variant-numeric:\s*tabular-nums/);
    expect(css + html + main).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
    expect(pkg.dependencies['@fontsource/inter']).toBe('5.3.0');
    const files = readdirSync(resolve(ROOT, 'node_modules/@fontsource/inter/files'));
    expect(files.some((f) => /vietnamese-700-normal\.woff2$/.test(f))).toBe(true);
  });

  it('the railway world is gone: no Barlow, no --rack-* tokens, no sticky event board', () => {
    expect(css + main).not.toMatch(/barlow/i);
    expect(Object.keys(pkg.dependencies).filter((d) => /barlow/.test(d))).toEqual([]);
    expect(css).not.toContain('--rack-');
    expect(css).not.toMatch(/station-plate|auth-plate|board-head|section-title/);
    // không còn quy tắc nào của .event-board có position: sticky
    const eventRules = css.match(/[^{}]*\.event-board[^{]*\{[^}]*\}/g) || [];
    for (const r of eventRules) expect(r, r).not.toMatch(/position:\s*sticky/);
    expect(css).not.toMatch(/linear-gradient|radial-gradient/);
  });

  it('browser surfaces: selection tint, accent focus ring, accent caret, themed scrollbar', () => {
    expect(css).toMatch(/::selection\s*\{[^}]*var\(--app-accent/);
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--app-accent\)[^}]*outline-offset:\s*2px/);
    expect(css).toMatch(/caret-color:\s*var\(--app-accent\)/);
    expect(css).toMatch(/scrollbar-width:\s*thin/);
  });

  it('phone (< 576px): status tiles drop the icon square, pad 10px 12px and use 14px values', () => {
    // Khối cuối file: phải đứng SAU các quy tắc nền .stat-tile/.status-chip/.stat-icon thì mới thắng được chúng.
    const at = css.lastIndexOf('@media (max-width: 575.98px)');
    expect(at).toBeGreaterThan(css.indexOf('.stat-icon {'));
    expect(at).toBeGreaterThan(css.indexOf('.status-chip {'));
    const phone = css.slice(at);
    expect(phone).toMatch(/\.stat-icon\s*\{\s*display:\s*none/);
    expect(phone).toMatch(/\.stat-tile\s*\{[^}]*padding:\s*10px 12px/);
    expect(phone).toMatch(/\.status-chip\s*\{[^}]*font-size:\s*14px/);
  });

  it('loads Bootstrap Icons from the pinned package (no CDN)', () => {
    expect(main).toContain("import 'bootstrap-icons/font/bootstrap-icons.min.css';");
  });
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const FRONTEND_DIR = path.join(__dirname, '..', '..', 'Frontend');

function doc() {
  let html = fs.readFileSync(path.join(FRONTEND_DIR, 'index.html'), 'utf8');
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  return new JSDOM(html).window.document;
}

test('index has viewport meta', () => {
  const meta = doc().querySelector('meta[name="viewport"]');
  assert.ok(meta, 'viewport meta missing');
  assert.match(meta.getAttribute('content'), /width=device-width/);
});

test('chart height comes from CSS class, not inline style', () => {
  const parent = doc().getElementById('historyChart').parentElement;
  assert.ok(parent.classList.contains('chart-box'), 'canvas parent needs .chart-box');
  assert.ok(!/height/i.test(parent.getAttribute('style') || ''), 'no inline height');
  const css = fs.readFileSync(path.join(FRONTEND_DIR, 'style.css'), 'utf8');
  assert.match(css, /\.chart-box\s*\{/);
  assert.match(css, /@media\s*\(max-width:\s*767\.98px\)/);
});

test('header status group wraps', () => {
  const group = doc().getElementById('deviceBadge').parentElement;
  assert.ok(group.classList.contains('flex-wrap'));
});

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const FRONTEND_DIR = path.join(__dirname, '..', '..', 'Frontend');
const PAGES = ['index.html', 'login.html'];
const URL_RE = /\b(?:src|href)="(https:\/\/[^"]+)"/g;
const PINNED_RE = /@\d+\.\d+\.\d+\//;

test('cdn versions pinned', () => {
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(FRONTEND_DIR, page), 'utf8');
    const urls = [...html.matchAll(URL_RE)].map((m) => m[1]);
    assert.ok(urls.length > 0, `${page} should reference at least one https CDN URL`);
    for (const url of urls) {
      assert.match(url, PINNED_RE, `${page}: CDN URL is not pinned to an exact version: ${url}`);
    }
  }
});

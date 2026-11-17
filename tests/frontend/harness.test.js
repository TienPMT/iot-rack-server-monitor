const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/loadPage');

test('loadPage loads index.html without scripts and records no fetches', () => {
  const page = loadPage({ scripts: [] });
  try {
    assert.strictEqual(page.document.title, 'Rack Server Monitor');
    assert.deepStrictEqual(page.fetchCalls, []);
    assert.doesNotThrow(() => page.close());
  } finally {
    page.close();
  }
});

test('top-level const/class from one script is visible to the next (shared global scope)', () => {
  const path = require('node:path');
  const page = loadPage({
    scripts: ['shared-a.js', 'shared-b.js'],
    scriptDir: path.join(__dirname, 'fixtures'),
  });
  try {
    assert.deepStrictEqual(
      JSON.parse(JSON.stringify(page.window.sharedResult)),
      { value: 42, hasClass: true },
    );
  } finally {
    page.close();
  }
});

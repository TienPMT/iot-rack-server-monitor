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

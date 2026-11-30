// Shared helpers for the tests. This file is not a test itself (its name does not end in .test.js).
const path = require('node:path');

// Put a fake in place of a real module BEFORE the code under test loads it,
// so the tests need no database and no network.
function stubModule(relPath, fakeExports) {
  const file = require.resolve(path.join(__dirname, relPath));
  require.cache[file] = { id: file, filename: file, loaded: true, exports: fakeExports };
}

// A tiny fake of Express's `res` that records what a controller sent back
function fakeRes() {
  const res = { statusCode: 200, body: undefined };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
}

// Run a promise while node:test's fake timers are on, moving the clock forward
// until it finishes. This makes retry waits (2 s, 4 s) and the 12 s timeout run instantly.
async function settle(promise, mock) {
  let done = false, value, error;
  promise.then(v => { done = true; value = v; }, e => { done = true; error = e; });
  while (!done) {
    await new Promise(resolve => setImmediate(resolve));
    mock.timers.tick(1000);
  }
  if (error) throw error;
  return value;
}

module.exports = { stubModule, fakeRes, settle };

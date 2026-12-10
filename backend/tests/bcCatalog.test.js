const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// data/bc-catalog.json is made by `node fetch-bc-catalog.js`. Without it these checks are skipped.
const file = path.join(__dirname, '..', 'data', 'bc-catalog.json');
const present = fs.existsSync(file);
const opts = { skip: present ? false : 'run node fetch-bc-catalog.js first' };
const catalog = present ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];

test('the Brooklyn College catalog is large', opts, () => {
  assert.ok(catalog.length > 2000, `only ${catalog.length} courses`);
});

test('every course has a normal code, a name and a department', opts, () => {
  for (const c of catalog) {
    assert.match(c.code, /^[A-Z]+ \d{4}[A-Z]?$/, `bad code: ${c.code}`);
    assert.ok(c.name.trim().length > 1, `${c.code} has no name`);
    assert.ok(c.department && c.department.length > 1, `${c.code} has no department`);
  }
});

test('course codes are unique', opts, () => {
  const codes = catalog.map((c) => c.code);
  assert.equal(new Set(codes).size, codes.length);
});

test('the computer science courses we already had are in the catalog', opts, () => {
  const codes = new Set(catalog.map((c) => c.code));
  for (const code of ['CISC 1110', 'CISC 3130', 'CISC 3115']) assert.ok(codes.has(code), `${code} is missing`);
});

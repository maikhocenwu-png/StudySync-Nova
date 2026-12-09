const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../catalog');

test('the catalog is a decent size', () => {
  assert.ok(catalog.length >= 30, `only ${catalog.length} courses`);
});

test('every course has a Brooklyn College style code and a name', () => {
  for (const c of catalog) {
    assert.match(c.code, /^CISC \d{4}W?$/, `bad code: ${c.code}`);
    assert.ok(c.name.trim().length > 3, `${c.code} has no name`);
  }
});

test('course codes are unique', () => {
  const codes = catalog.map(c => c.code);
  assert.equal(new Set(codes).size, codes.length);
});

test('every course has at least 5 topics, with sensible titles', () => {
  for (const c of catalog) {
    assert.ok(Array.isArray(c.topics) && c.topics.length >= 5, `${c.code} has too few topics`);
    for (const t of c.topics) {
      assert.equal(typeof t, 'string');
      assert.ok(t.trim().length >= 3 && t.length <= 60, `${c.code}: bad topic "${t}"`);
      assert.equal(t, t.trim(), `${c.code}: "${t}" has extra spaces`);
    }
  }
});

test('topics are not repeated inside one course (the database would store them twice)', () => {
  for (const c of catalog) {
    const lower = c.topics.map(t => t.toLowerCase());
    assert.equal(new Set(lower).size, lower.length, `${c.code} repeats a topic`);
  }
});

test('the three original courses keep their original topics, so existing quiz history still matches', () => {
  const original = {
    'CISC 3130': ['Linked Lists', 'Stacks and Queues', 'Trees', 'Hash Tables', 'Sorting Algorithms'],
    'CISC 3115': ['Object-Oriented Programming', 'Inheritance', 'Interfaces'],
    'CISC 3140': ['REST APIs', 'Databases', 'Authentication']
  };
  for (const [code, topics] of Object.entries(original)) {
    const course = catalog.find(c => c.code === code);
    assert.ok(course, `${code} is missing`);
    for (const t of topics) assert.ok(course.topics.includes(t), `${code} lost the topic "${t}"`);
  }
});

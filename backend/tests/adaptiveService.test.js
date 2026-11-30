const test = require('node:test');
const assert = require('node:assert/strict');
const { nextDifficulty } = require('../src/services/adaptiveService');

test('80 or above moves up one level', () => {
  assert.equal(nextDifficulty('beginner', 80), 'intermediate');
  assert.equal(nextDifficulty('intermediate', 100), 'advanced');
});
test('stays at advanced when already at the top', () => {
  assert.equal(nextDifficulty('advanced', 90), 'advanced');
});
test('below 40 moves down one level', () => {
  assert.equal(nextDifficulty('advanced', 39), 'intermediate');
  assert.equal(nextDifficulty('beginner', 0), 'beginner');
});
test('40 to 79 stays the same', () => {
  assert.equal(nextDifficulty('intermediate', 40), 'intermediate');
  assert.equal(nextDifficulty('intermediate', 79), 'intermediate');
});
test('bad input falls back safely', () => {
  assert.equal(nextDifficulty('nonsense', 50), 'beginner');
  assert.equal(nextDifficulty('intermediate', undefined), 'intermediate');
});
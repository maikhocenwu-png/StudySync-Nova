const test = require('node:test');
const assert = require('node:assert/strict');
const { topicStatus } = require('../src/services/adaptiveService');

test('80 or above is "strong"', () => {
  assert.equal(topicStatus(80), 'strong');
  assert.equal(topicStatus(100), 'strong');
});

test('60 to 79 is "improving" (boundaries 60 and 79)', () => {
  assert.equal(topicStatus(60), 'improving');
  assert.equal(topicStatus(79.9), 'improving');
});

test('below 60 is "needs practice" (boundaries 59 and 0)', () => {
  assert.equal(topicStatus(59.9), 'needs practice');
  assert.equal(topicStatus(0), 'needs practice');
});

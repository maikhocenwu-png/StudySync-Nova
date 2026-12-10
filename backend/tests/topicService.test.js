const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanTopics, buildTopicPrompt, generateTopics } = require('../src/services/topicService');

test('cleanTopics keeps good titles, trims them and removes duplicates', () => {
  const out = cleanTopics(['  Linked Lists ', 'linked lists', 'Stacks and Queues.', 'Trees', 'Hash Tables']);
  assert.deepEqual(out, ['Linked Lists', 'Stacks and Queues', 'Trees', 'Hash Tables']);
});

test('cleanTopics drops items that are not usable titles', () => {
  const out = cleanTopics([42, null, 'ab', 'x'.repeat(61), 'Sorting', 'Searching', 'Graphs', 'Recursion']);
  assert.deepEqual(out, ['Sorting', 'Searching', 'Graphs', 'Recursion']);
});

test('cleanTopics returns null when too few topics are left, or the input is not a list', () => {
  assert.equal(cleanTopics(['One', 'Two', 'Three']), null);
  assert.equal(cleanTopics('not a list'), null);
  assert.equal(cleanTopics(null), null);
});

test('cleanTopics never returns more than 8 topics', () => {
  const many = Array.from({ length: 20 }, (_, i) => `Topic number ${i}`);
  assert.equal(cleanTopics(many).length, 8);
});

test('the prompt names the course and includes the catalog description when there is one', () => {
  const p = buildTopicPrompt({ code: 'ACCT 2001', name: 'Principles of Accounting I', description: 'Financial accounting.' });
  assert.match(p, /ACCT 2001 Principles of Accounting I/);
  assert.match(p, /Financial accounting\./);
  assert.doesNotMatch(buildTopicPrompt({ code: 'X 1', name: 'Y' }), /Catalog description/);
});

test('without a Gemini key, generateTopics gives up quietly (the route then asks the student to retry)', async () => {
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    assert.equal(await generateTopics({ code: 'X 1', name: 'Y' }), null);
  } finally {
    if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
  }
});

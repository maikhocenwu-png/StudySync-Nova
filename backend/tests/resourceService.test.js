const test = require('node:test');
const assert = require('node:assert/strict');
const { studyResources } = require('../src/services/resourceService');

test('an empty or missing topic gives no links', () => {
  assert.deepEqual(studyResources(''), []);
  assert.deepEqual(studyResources(undefined), []);
  assert.deepEqual(studyResources('   '), []);
});

test('every topic gets video, tutorial and Wikipedia search links', () => {
  const links = studyResources('Recursion', 'CISC 3130');
  assert.deepEqual(links.map(l => new URL(l.url).hostname), ['www.youtube.com', 'www.google.com', 'en.wikipedia.org']);
  assert.ok(links.every(l => l.label && l.url.startsWith('https://')));
});

test('the topic is URL-encoded, so odd characters cannot break or change the link', () => {
  const links = studyResources('Pointers & References?', 'CISC 3130');
  assert.equal(links.length, 3);
  for (const l of links) {
    const url = new URL(l.url);
    assert.ok([...url.searchParams.values()][0].includes('Pointers & References?'));
  }
});

test('Data Structures topics get a hand-picked page first', () => {
  const first = (topic) => studyResources(topic, 'CISC 3130')[0].url;
  assert.equal(first('Linked Lists'), 'https://visualgo.net/en/list');
  assert.equal(first('Stacks and Queues'), 'https://visualgo.net/en/list');
  assert.equal(first('Trees'), 'https://visualgo.net/en/bst');
  assert.equal(first('Binary Search Trees'), 'https://visualgo.net/en/bst');
  assert.equal(first('Hash Tables'), 'https://visualgo.net/en/hashtable');
  assert.equal(first('Sorting Algorithms'), 'https://visualgo.net/en/sorting');
});

test('the same topic name in another course does not get the Data Structures page', () => {
  assert.equal(studyResources('Parse Trees', 'CISC 3390').length, 3);
  assert.equal(studyResources('Trees', 'CISC 3220').length, 3);
  assert.equal(studyResources('Message Queues', 'CISC 3320').length, 3);
  assert.equal(studyResources('Sorting Algorithms').length, 3);   // no course given
});

test('inside Data Structures, "tree" must be a whole word or "binary search tree"', () => {
  assert.equal(studyResources('Street Smarts', 'CISC 3130').length, 3);
  assert.equal(studyResources('Syntax Trees', 'CISC 3130').length, 3);
});

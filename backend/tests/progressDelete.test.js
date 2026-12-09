const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fake database ----
let myQuizzes, calls, dbDown;
const sequelize = { transaction: async (fn) => fn({ id: 'tx' }) };
stubModule('../src/models', {
  sequelize,
  Quiz: {
    findAll: async (q) => { if (dbDown) throw new Error('db down'); calls.push(['findQuizzes', q]); return myQuizzes; },
    destroy: async (q) => { calls.push(['destroyQuizzes', q]); }
  },
  Question: { destroy: async (q) => { calls.push(['destroyQuestions', q]); } },
  Topic: {}, Course: {}
});
const { deleteTopicProgress } = require('../src/controllers/progressController');

test.beforeEach(() => { myQuizzes = [{ id: 10 }, { id: 11 }]; calls = []; dbDown = false; });

const call = async (topicId) => {
  const res = fakeRes();
  await deleteTopicProgress({ user: { id: 7 }, params: { topicId } }, res);
  return res;
};

test('deletes only this student\'s quizzes for the topic, questions first', async () => {
  const res = await call('5');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.deleted_quizzes, 2);
  const find = calls.find(c => c[0] === 'findQuizzes')[1];
  assert.deepEqual(find.where, { user_id: 7, topic_id: 5 });
  assert.deepEqual(calls.map(c => c[0]), ['findQuizzes', 'destroyQuestions', 'destroyQuizzes']);
  assert.deepEqual(calls[1][1].where.quiz_id, [10, 11]);
  assert.deepEqual(calls[2][1].where.id, [10, 11]);
});

test('runs inside the transaction', async () => {
  await call('5');
  assert.ok(calls.every(c => c[1].transaction));
});

test('returns 404 and deletes nothing when there are no results for the topic', async () => {
  myQuizzes = [];
  const res = await call('5');
  assert.equal(res.statusCode, 404);
  assert.deepEqual(calls.map(c => c[0]), ['findQuizzes']);
});

test('rejects a bad topic id with 400', async () => {
  for (const bad of ['abc', '0', '-3', '1.5']) {
    const res = await call(bad);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(calls.length, 0);
});

test('returns 500 with a plain message when the database fails', async () => {
  dbDown = true;
  const orig = console.error; console.error = () => {};
  try {
    const res = await call('5');
    assert.equal(res.statusCode, 500);
    assert.ok(res.body.error);
  } finally { console.error = orig; }
});

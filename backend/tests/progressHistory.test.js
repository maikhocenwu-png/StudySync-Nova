const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fake database ----
let quizzes, topicRow, findArgs, dbDown;
stubModule('../src/models', {
  sequelize: {},
  Quiz: { findAll: async (q) => { if (dbDown) throw new Error('db down'); findArgs = q; return quizzes; } },
  Question: { name: 'Question' },
  Topic: { findByPk: async () => topicRow },
  Course: {}
});
const { getTopicHistory, suggestionFor } = require('../src/controllers/progressController');

const q = (prompt, correct, given, explanation = null) => ({
  prompt, choices: ['A', 'B', 'C', 'D'], correct_index: correct, user_answer_index: given, explanation
});

test.beforeEach(() => {
  dbDown = false;
  topicRow = { id: 5, title: 'Linked Lists', Course: { code: 'CISC 3130', name: 'Data Structures' } };
  quizzes = [
    { id: 12, score: 80, difficulty: 'intermediate', completed_at: '2026-12-09T10:00:00Z',
      Questions: [q('What is a node?', 0, 0), q('What is a head pointer?', 1, 2, 'It points at the first node.')] },
    { id: 11, score: 20, difficulty: 'beginner', completed_at: '2026-12-08T10:00:00Z',
      Questions: [q('What is a head pointer?', 1, 0, 'It points at the first node.'), q('What is a tail?', 3, null)] }
  ];
});

const call = async (topicId = '5') => {
  const res = fakeRes();
  await getTopicHistory({ user: { id: 7 }, params: { topicId } }, res);
  return res;
};

test('asks only for this student\'s finished quizzes on the topic, newest first', async () => {
  await call();
  assert.equal(findArgs.where.user_id, 7);
  assert.equal(findArgs.where.topic_id, 5);
  assert.deepEqual(findArgs.order[0], ['completed_at', 'DESC']);
});

test('returns every attempt with the answers marked right or wrong', async () => {
  const res = await call();
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.attempts.length, 2);
  const first = res.body.attempts[0];
  assert.equal(first.correct, 1);
  assert.equal(first.total, 2);
  assert.equal(first.questions[0].correct, true);
  assert.equal(first.questions[1].correct, false);
  assert.equal(res.body.attempts[1].questions[1].your_answer, null); // left blank
  assert.equal(res.body.attempts[1].questions[1].correct, false);
});

test('summary has attempts, average, best and latest score', async () => {
  const { summary } = (await call()).body;
  assert.deepEqual(summary, { attempts: 2, average_score: 50, best_score: 80, latest_score: 80, status: 'needs practice' });
});

test('mistakes list each missed question once, with the answer text, even if missed twice', async () => {
  const { mistakes } = (await call()).body;
  assert.equal(mistakes.length, 2);
  const head = mistakes.find((m) => m.question === 'What is a head pointer?');
  assert.equal(head.your_answer, 'C');          // newest attempt wins
  assert.equal(head.correct_answer, 'B');
  assert.equal(head.explanation, 'It points at the first node.');
  assert.equal(mistakes.find((m) => m.question === 'What is a tail?').your_answer, null);
});

test('includes the topic, a study suggestion and study links', async () => {
  const body = (await call()).body;
  assert.equal(body.topic.title, 'Linked Lists');
  assert.equal(body.topic.course_code, 'CISC 3130');
  assert.match(body.suggestion, /50%/);
  assert.ok(body.resources.length >= 3);
});

test('suggestion changes with the status', () => {
  assert.match(suggestionFor('strong', 90), /doing well/);
  assert.match(suggestionFor('improving', 70), /getting there/);
  assert.match(suggestionFor('needs practice', 30), /needs more practice/);
});

test('a topic with no finished quizzes gives 404, a bad id 400, a database error 500', async () => {
  quizzes = [];
  assert.equal((await call()).statusCode, 404);
  assert.equal((await call('abc')).statusCode, 400);
  quizzes = [{ id: 1, score: 50, Questions: [] }];
  dbDown = true;
  assert.equal((await call()).statusCode, 500);
});

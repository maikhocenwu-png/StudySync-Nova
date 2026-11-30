const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fake database: tests set `quizzes` (the finished quizzes the query "returns") ----
let quizzes = [];
let lastQuery = null;
let dbDown = false;
stubModule('../src/models', {
  Quiz: {
    findAll: async (query) => {
      if (dbDown) throw new Error('db down');
      lastQuery = query;
      return quizzes;
    }
  },
  Topic: {},
  Course: {}
});
const { getProgress } = require('../src/controllers/progressController');

test.beforeEach(() => { quizzes = []; lastQuery = null; dbDown = false; });

// helper: one finished quiz
const quiz = (topic_id, title, score, difficulty = 'beginner') => ({
  topic_id, score, difficulty,
  Topic: { title, Course: { code: 'CISC 3130' } }
});

const run = async (userId = 7) => {
  const res = fakeRes();
  await getProgress({ user: { id: userId } }, res);
  return res;
};

test('no completed quizzes: empty list, no recommendation, friendly message', async () => {
  const res = await run();
  assert.deepEqual(res.body.topics, []);
  assert.equal(res.body.recommendation, null);
  assert.equal(res.body.message, 'No completed quizzes yet');
});

test('only asks the database for the logged-in user\'s quizzes', async () => {
  await run(7);
  assert.equal(lastQuery.where.user_id, 7);
});

test('groups attempts by topic and rounds the average', async () => {
  quizzes = [quiz(1, 'Linked Lists', 70), quiz(1, 'Linked Lists', 85), quiz(1, 'Linked Lists', 80)];
  const { topics } = (await run()).body;
  assert.equal(topics.length, 1);
  assert.equal(topics[0].attempts, 3);
  assert.equal(topics[0].average_score, 78); // (70 + 85 + 80) / 3 = 78.33
});

test('latest_score and current_difficulty come from the most recent quiz', async () => {
  quizzes = [quiz(1, 'Linked Lists', 50, 'beginner'), quiz(1, 'Linked Lists', 90, 'intermediate')];
  const [t] = (await run()).body.topics;
  assert.equal(t.latest_score, 90);
  assert.equal(t.current_difficulty, 'intermediate');
});

test('topics are sorted weakest first', async () => {
  quizzes = [quiz(1, 'Stacks', 95), quiz(2, 'Trees', 30), quiz(3, 'Queues', 65)];
  const names = (await run()).body.topics.map(t => t.topic);
  assert.deepEqual(names, ['Trees', 'Queues', 'Stacks']);
});

test('recommends the weakest topic that is not already strong, with a reason', async () => {
  quizzes = [quiz(1, 'Stacks', 95), quiz(2, 'Trees', 30), quiz(2, 'Trees', 50)];
  const { recommendation } = (await run()).body;
  assert.equal(recommendation.topic, 'Trees');
  assert.equal(recommendation.topic_id, 2);
  assert.match(recommendation.reason, /40% over 2 attempt/);
});

test('when every topic is strong there is no recommendation and a message says so', async () => {
  quizzes = [quiz(1, 'Stacks', 90), quiz(2, 'Trees', 85)];
  const body = (await run()).body;
  assert.equal(body.recommendation, null);
  assert.match(body.message, /look strong/);
});

test('status labels follow the average (strong / improving / needs practice)', async () => {
  quizzes = [quiz(1, 'A', 80), quiz(2, 'B', 60), quiz(3, 'C', 59)];
  const status = Object.fromEntries((await run()).body.topics.map(t => [t.topic, t.status]));
  assert.deepEqual(status, { A: 'strong', B: 'improving', C: 'needs practice' });
});

test('a database failure returns 500 instead of crashing', async (t) => {
  t.mock.method(console, 'error', () => {});
  dbDown = true;
  const res = await run();
  assert.equal(res.statusCode, 500);
});

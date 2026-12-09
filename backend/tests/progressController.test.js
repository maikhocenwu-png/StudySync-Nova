const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fake database: tests set `quizzes` (the finished quizzes the query "returns") ----
let quizzes = [];
let lastQuery = null;
let dbDown = false;
let questionRows = [];
let mistakesDown = false;
let lastMistakesQuery = null;
stubModule('../src/models', {
  Quiz: {
    findAll: async (query) => {
      if (dbDown) throw new Error('db down');
      lastQuery = query;
      return quizzes;
    }
  },
  Topic: {},
  Course: {},
  Question: {
    findAll: async (query) => {
      if (mistakesDown) throw new Error('db down');
      lastMistakesQuery = query;
      return questionRows;
    }
  }
});
const { getProgress } = require('../src/controllers/progressController');

test.beforeEach(() => { quizzes = []; lastQuery = null; dbDown = false; questionRows = []; mistakesDown = false; lastMistakesQuery = null; });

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

// =================== the recommendation: what you missed and what to read ===================
// helper: a saved question. `answered` is the choice index the student picked (null = no answer)
const row = (n, answered, correct = 0, explanation = `Explanation ${n}`) => ({
  prompt: `Question ${n}?`,
  choices: [`a${n}`, `b${n}`, `c${n}`, `d${n}`],
  correct_index: correct,
  user_answer_index: answered,
  explanation
});
const weakTopic = () => { quizzes = [quiz(2, 'Trees', 30)]; };

test('recommendation lists the questions that were answered wrong, with both answers and the explanation', async () => {
  weakTopic();
  questionRows = [row(1, 2)];
  const { recommendation } = (await run()).body;
  assert.deepEqual(recommendation.missed, [
    { question: 'Question 1?', your_answer: 'c1', correct_answer: 'a1', explanation: 'Explanation 1' }
  ]);
});

test('recommendation leaves out questions that were answered correctly', async () => {
  weakTopic();
  questionRows = [row(1, 0), row(2, 3), row(3, 0)];   // 1 and 3 are right, 2 is wrong
  const { missed } = (await run()).body.recommendation;
  assert.deepEqual(missed.map(m => m.question), ['Question 2?']);
});

test('recommendation shows an unanswered question with your_answer null', async () => {
  weakTopic();
  questionRows = [row(1, null)];
  const { missed } = (await run()).body.recommendation;
  assert.equal(missed[0].your_answer, null);
});

test('recommendation shows at most 5 missed questions, newest first', async () => {
  weakTopic();
  questionRows = [1, 2, 3, 4, 5, 6, 7].map(n => row(n, 1));
  const { missed } = (await run()).body.recommendation;
  assert.deepEqual(missed.map(m => m.question), ['Question 1?', 'Question 2?', 'Question 3?', 'Question 4?', 'Question 5?']);
});

test('an old question without an explanation gives explanation null', async () => {
  weakTopic();
  questionRows = [row(1, 1, 0, undefined)];
  questionRows[0].explanation = null;
  assert.equal((await run()).body.recommendation.missed[0].explanation, null);
});

test('missed questions are only looked up for this user and the recommended topic', async () => {
  weakTopic();
  await run(7);
  const where = lastMistakesQuery.include[0].where;
  assert.equal(where.user_id, 7);
  assert.equal(where.topic_id, 2);
});

test('recommendation includes study links built from the topic', async () => {
  weakTopic();
  const { resources } = (await run()).body.recommendation;
  assert.ok(resources.some(r => r.url.includes('visualgo.net/en/bst')), 'a hand-picked page for trees');
  assert.ok(resources.some(r => r.url.includes('youtube.com') && r.url.includes('Trees')));
});

test('if the missed-questions lookup fails, the recommendation still works with an empty list', async (t) => {
  t.mock.method(console, 'error', () => {});
  weakTopic();
  mistakesDown = true;
  const res = await run();
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.recommendation.topic, 'Trees');
  assert.deepEqual(res.body.recommendation.missed, []);
});

test('no recommendation means no missed-questions lookup at all', async () => {
  quizzes = [quiz(1, 'Stacks', 95)];
  await run();
  assert.equal(lastMistakesQuery, null);
});

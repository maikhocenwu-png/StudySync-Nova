const test = require('node:test');
const { mock } = test;
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fakes: no database and no Gemini are used ----
const state = {};
function reset() {
  state.user = { id: 7, difficulty_pref: 'beginner' };
  state.topic = { id: 1, title: 'Linked Lists', Course: { code: 'CISC 3130', name: 'Data Structures' } };
  state.lastQuiz = null;          // the student's most recent finished quiz on this topic
  state.material = null;          // uploaded study notes
  state.earlier = [];             // prompts of questions the student saw before
  state.generatorArgs = null;     // what the quiz controller asked Gemini for
  state.createdQuiz = null;       // what was saved as the quiz
  state.savedQuestions = null;    // what was saved as questions
  state.quizForSubmit = null;     // the quiz that submitQuiz will find
  state.dbDown = false;
}

const generated = [2, 0, 1, 3, 2].map((correctIndex, i) => ({
  question: `Generated question ${i + 1} text`,
  choices: ['A', 'B', 'C', 'D'],
  correctIndex,
  explanation: `Because of reason ${i + 1}.`
}));

stubModule('../src/models', {
  User: { findByPk: async () => state.user },
  Topic: {
    findByPk: async (id) => {
      if (state.dbDown) throw new Error('db down');
      return id === state.topic.id ? state.topic : null;
    }
  },
  Quiz: {
    findOne: async () => state.lastQuiz,
    create: async (data) => { state.createdQuiz = data; return { id: 99, ...data }; },
    findByPk: async () => state.quizForSubmit
  },
  Question: {
    findAll: async () => state.earlier.map(prompt => ({ prompt })),
    bulkCreate: async (rows) => { state.savedQuestions = rows; return rows.map((r, i) => ({ id: 100 + i, ...r })); }
  },
  StudyMaterial: { findOne: async () => state.material },
  Course: {}
});
stubModule('../src/services/aiService', {
  generateQuestions: async (args) => {
    state.generatorArgs = args;
    return { questions: generated, source: 'gemini' };
  }
});
const { createQuiz, submitQuiz } = require('../src/controllers/quizController');

test.beforeEach(() => { reset(); mock.method(console, 'log', () => {}); });
test.afterEach(() => mock.restoreAll());

const create = async (body) => {
  const res = fakeRes();
  await createQuiz({ body, user: { id: 7 } }, res);
  return res;
};

// =================== createQuiz ===================
test('createQuiz: missing topic_id returns 400', async () => {
  const res = await create({});
  assert.equal(res.statusCode, 400);
});

test('createQuiz: unknown topic returns 404', async () => {
  const res = await create({ topic_id: 12345 });
  assert.equal(res.statusCode, 404);
});

test('createQuiz: an invalid difficulty returns 400', async () => {
  const res = await create({ topic_id: 1, difficulty: 'impossible' });
  assert.equal(res.statusCode, 400);
});

test('createQuiz: a first quiz uses the student\'s preferred difficulty', async () => {
  state.user.difficulty_pref = 'intermediate';
  const res = await create({ topic_id: 1 });
  assert.equal(res.statusCode, 201);
  assert.equal(state.generatorArgs.difficulty, 'intermediate');
  assert.equal(state.createdQuiz.difficulty, 'intermediate');
});

test('createQuiz: difficulty adapts to the last score (90 on intermediate -> advanced)', async () => {
  state.lastQuiz = { difficulty: 'intermediate', score: 90 };
  await create({ topic_id: 1 });
  assert.equal(state.generatorArgs.difficulty, 'advanced');
});

test('createQuiz: a low last score moves the student down (20 on intermediate -> beginner)', async () => {
  state.lastQuiz = { difficulty: 'intermediate', score: 20 };
  await create({ topic_id: 1 });
  assert.equal(state.generatorArgs.difficulty, 'beginner');
});

test('createQuiz: an explicit difficulty in the request wins over the adaptive rule', async () => {
  state.lastQuiz = { difficulty: 'intermediate', score: 90 };
  await create({ topic_id: 1, difficulty: 'beginner' });
  assert.equal(state.generatorArgs.difficulty, 'beginner');
});

test('createQuiz: gives Gemini the course, topic, notes and earlier questions to avoid', async () => {
  state.material = { content: 'My notes about pointers' };
  state.earlier = ['Old question one?', 'Old question two?'];
  await create({ topic_id: 1 });
  assert.equal(state.generatorArgs.courseCode, 'CISC 3130');
  assert.equal(state.generatorArgs.courseName, 'Data Structures');
  assert.equal(state.generatorArgs.topicTitle, 'Linked Lists');
  assert.equal(state.generatorArgs.notesText, 'My notes about pointers');
  assert.deepEqual(state.generatorArgs.avoid, ['Old question one?', 'Old question two?']);
});

test('createQuiz: still works for a topic with no course attached', async () => {
  state.topic.Course = null;
  const res = await create({ topic_id: 1 });
  assert.equal(res.statusCode, 201);
  assert.equal(state.generatorArgs.courseCode, '');
});

test('createQuiz: the response NEVER contains the correct answers (security)', async () => {
  const res = await create({ topic_id: 1 });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.source, 'gemini');
  assert.equal(res.body.questions.length, 5);
  for (const q of res.body.questions) {
    assert.deepEqual(Object.keys(q).sort(), ['choices', 'id', 'prompt']);
  }
  assert.ok(!JSON.stringify(res.body).includes('correct'));
});

test('createQuiz: the correct answers are kept on the server (saved as correct_index)', async () => {
  await create({ topic_id: 1 });
  assert.deepEqual(state.savedQuestions.map(q => q.correct_index), [2, 0, 1, 3, 2]);
  assert.ok(state.savedQuestions.every(q => q.quiz_id === 99));
});

test('createQuiz: logs which source served the quiz (gemini, bank or mock)', async () => {
  await create({ topic_id: 1 });
  const lines = console.log.mock.calls.map(c => c.arguments[0]);
  assert.ok(lines.some(l => l.includes('source=gemini') && l.includes('topic=1') && l.includes('questions=5')));
});

test('createQuiz: explanations are saved with the questions but not sent before the quiz is done', async () => {
  const res = await create({ topic_id: 1 });
  assert.deepEqual(state.savedQuestions.map(q => q.explanation), [1, 2, 3, 4, 5].map(n => `Because of reason ${n}.`));
  assert.ok(!JSON.stringify(res.body).includes('Because of reason'));
});

test('createQuiz: a question without an explanation is saved with null', async () => {
  generated.forEach(q => delete q.explanation);
  try {
    await create({ topic_id: 1 });
    assert.ok(state.savedQuestions.every(q => q.explanation === null));
  } finally {
    generated.forEach((q, i) => { q.explanation = `Because of reason ${i + 1}.`; });
  }
});

test('createQuiz: a database failure returns 500 instead of crashing', async (t) => {
  t.mock.method(console, 'error', () => {});
  state.dbDown = true;
  const res = await create({ topic_id: 1 });
  assert.equal(res.statusCode, 500);
});

// =================== submitQuiz ===================
// A fake quiz with 3 questions whose correct answers are 2, 0 and 1
function makeQuiz(overrides = {}) {
  const questionUpdates = [];
  const rows = [
    { id: 1, prompt: 'Q1', choices: ['a', 'b', 'c', 'd'], correct_index: 2, explanation: 'Q1 is c because...' },
    { id: 2, prompt: 'Q2', choices: ['a', 'b', 'c', 'd'], correct_index: 0 },
    { id: 3, prompt: 'Q3', choices: ['a', 'b', 'c', 'd'], correct_index: 1 }
  ];
  const quiz = {
    id: 5, user_id: 7, completed_at: null, finished: null,
    Topic: { title: 'Linked Lists', Course: { code: 'CISC 3130' } },
    Questions: rows.map(r => ({ ...r, update: async (v) => { questionUpdates.push({ id: r.id, ...v }); } })),
    update: async (v) => { quiz.finished = v; if (v.completed_at) quiz.completed_at = v.completed_at; },
    ...overrides
  };
  return { quiz, questionUpdates };
}

const submit = async (answers, userId = 7) => {
  const res = fakeRes();
  await submitQuiz({ params: { id: 5 }, body: { answers }, user: { id: userId } }, res);
  return res;
};

test('submitQuiz: quiz not found returns 404', async () => {
  state.quizForSubmit = null;
  assert.equal((await submit([])).statusCode, 404);
});

test('submitQuiz: someone else\'s quiz returns 403', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  assert.equal((await submit([], 8)).statusCode, 403);
});

test('submitQuiz: an already submitted quiz returns 409', async () => {
  state.quizForSubmit = makeQuiz({ completed_at: new Date() }).quiz;
  assert.equal((await submit([])).statusCode, 409);
});

test('submitQuiz: answers that are not an array return 400', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  assert.equal((await submit('not an array')).statusCode, 400);
});

test('submitQuiz: scores on the server (1 right, 1 wrong, 1 unanswered = 33%)', async () => {
  const { quiz } = makeQuiz();
  state.quizForSubmit = quiz;
  const res = await submit([
    { question_id: 1, answer_index: 2 },   // correct
    { question_id: 2, answer_index: 3 }    // wrong; question 3 is left unanswered
  ]);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.correct, 1);
  assert.equal(res.body.total, 3);
  assert.equal(res.body.score, 33);
});

test('submitQuiz: the review shows which answers were right, wrong or skipped', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  const { review } = (await submit([
    { question_id: 1, answer_index: 2 },
    { question_id: 2, answer_index: 3 }
  ])).body;
  assert.deepEqual(
    review.map(r => [r.question_id, r.your_answer, r.correct_answer, r.correct]),
    [[1, 2, 2, true], [2, 3, 0, false], [3, null, 1, false]]
  );
});

test('submitQuiz: the review includes the explanation (null when a question has none)', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  const { review } = (await submit([{ question_id: 1, answer_index: 0 }])).body;
  assert.equal(review[0].explanation, 'Q1 is c because...');
  assert.equal(review[1].explanation, null);
});

test('submitQuiz: returns study links for the quiz topic', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  const { resources } = (await submit([])).body;
  assert.ok(resources.length >= 3);
  assert.ok(resources.some(r => r.url.includes('visualgo.net/en/list')));
});

test('submitQuiz: a topic without a course still gets the search links', async () => {
  state.quizForSubmit = makeQuiz({ Topic: { title: 'Linked Lists', Course: null } }).quiz;
  const { resources } = (await submit([])).body;
  assert.equal(resources.length, 3);   // no hand-picked page without the matching course
});

test('submitQuiz: still works if the topic did not load (no links)', async () => {
  state.quizForSubmit = makeQuiz({ Topic: undefined }).quiz;
  const res = await submit([]);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.resources, []);
});

test('submitQuiz: all correct = 100, none correct = 0', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  const all = await submit([
    { question_id: 1, answer_index: 2 }, { question_id: 2, answer_index: 0 }, { question_id: 3, answer_index: 1 }
  ]);
  assert.equal(all.body.score, 100);

  state.quizForSubmit = makeQuiz().quiz;
  const none = await submit([]);
  assert.equal(none.body.score, 0);
});

test('submitQuiz: saves each answer, the score and the finish time', async () => {
  const { quiz, questionUpdates } = makeQuiz();
  state.quizForSubmit = quiz;
  await submit([{ question_id: 1, answer_index: 2 }]);
  assert.deepEqual(questionUpdates.map(u => u.user_answer_index), [2, null, null]);
  assert.equal(quiz.finished.score, 33);
  assert.ok(quiz.finished.completed_at instanceof Date);
});

test('submitQuiz: question ids sent as text ("1") still match', async () => {
  state.quizForSubmit = makeQuiz().quiz;
  const res = await submit([{ question_id: '1', answer_index: 2 }]);
  assert.equal(res.body.correct, 1);
});

test('submitQuiz: a quiz with no questions scores 0 (no divide-by-zero)', async () => {
  state.quizForSubmit = makeQuiz({ Questions: [] }).quiz;
  const res = await submit([]);
  assert.equal(res.body.score, 0);
  assert.equal(res.body.total, 0);
});

test('submitQuiz: a database failure while saving returns 500 instead of crashing', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { quiz } = makeQuiz();
  quiz.Questions[0].update = async () => { throw new Error('db down'); };
  state.quizForSubmit = quiz;
  const res = await submit([{ question_id: 1, answer_index: 2 }]);
  assert.equal(res.statusCode, 500);
});

// A known gap, kept visible on purpose: submitQuiz checks "already submitted" and then updates,
// without a transaction, so two fast double-clicks could both be scored.
test('submitQuiz: two simultaneous submits should score only once (needs a transaction + row lock)',
  { todo: 'not implemented yet' },
  async () => {
    const { quiz } = makeQuiz();
    state.quizForSubmit = quiz;
    const [a, b] = await Promise.all([
      submit([{ question_id: 1, answer_index: 2 }]),
      submit([{ question_id: 1, answer_index: 2 }])
    ]);
    assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 409]);
  });

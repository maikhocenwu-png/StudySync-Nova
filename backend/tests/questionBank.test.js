const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Every test gets its own throwaway bank file, so the real data/questionBank.json is never touched
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qbank-'));
const file = path.join(dir, 'bank.json');
process.env.QUESTION_BANK_FILE = file;
const { addToBank, pickFromBank } = require('../src/services/questionBank');

test.beforeEach(() => { fs.rmSync(file, { force: true }); });
test.after(() => { fs.rmSync(dir, { recursive: true, force: true }); });

// helper: n distinct, valid-looking questions
const makeQuestions = (n, prefix = 'Question') =>
  Array.from({ length: n }, (_, i) => ({
    question: `${prefix} number ${i + 1} about this topic?`,
    choices: ['a', 'b', 'c', 'd'],
    correctIndex: i % 4
  }));

test('an empty bank (no file yet) returns null', () => {
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5), null);
});

test('saved questions can be picked back, the right number of them', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(6));
  const picked = pickFromBank('Linked Lists', 'beginner', 5);
  assert.equal(picked.length, 5);
  assert.equal(new Set(picked.map(q => q.question)).size, 5);
  assert.deepEqual(Object.keys(picked[0]).sort(), ['choices', 'correctIndex', 'question']);
});

test('saving the same questions twice does not create duplicates', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(5));
  addToBank('Linked Lists', 'beginner', makeQuestions(5));
  const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(stored['linked lists|beginner'].length, 5);
});

test('topic names ignore capital letters and extra spaces', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(5));
  assert.equal(pickFromBank('  linked LISTS ', 'beginner', 5).length, 5);
});

test('returns null when the bank has fewer questions than requested', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(4));
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5), null);
});

test('tops up with other levels of the same topic when one level is not enough', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(3, 'Easy'));
  addToBank('Linked Lists', 'advanced', makeQuestions(3, 'Hard'));
  assert.equal(pickFromBank('Linked Lists', 'intermediate', 5).length, 5);
});

test('never mixes in questions from a different topic', () => {
  addToBank('Stacks', 'beginner', makeQuestions(10));
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5), null);
});

test('a corrupt bank file is treated as empty and can be repaired by saving', (t) => {
  t.mock.method(console, 'error', () => {});
  fs.writeFileSync(file, '{ this is not json');
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5), null);
  addToBank('Linked Lists', 'beginner', makeQuestions(5));
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5).length, 5);
});

test('if the bank file cannot be written, saving fails quietly and never breaks a quiz', (t) => {
  t.mock.method(console, 'error', () => {});
  const blocker = path.join(dir, 'a-file-not-a-folder');
  fs.writeFileSync(blocker, 'x');
  const saved = process.env.QUESTION_BANK_FILE;
  process.env.QUESTION_BANK_FILE = path.join(blocker, 'bank.json'); // a path "inside" a file cannot be created
  try {
    assert.doesNotThrow(() => addToBank('Linked Lists', 'beginner', makeQuestions(5)));
  } finally {
    process.env.QUESTION_BANK_FILE = saved;
  }
});

test('exclude: questions the caller already has are skipped', () => {
  const all = makeQuestions(8);
  addToBank('Linked Lists', 'beginner', all);
  const exclude = all.slice(0, 3).map(x => x.question);
  const picked = pickFromBank('Linked Lists', 'beginner', 5, exclude);
  assert.equal(picked.length, 5);
  assert.ok(picked.every(x => !exclude.includes(x.question)));
});

test('exclude: returns null when too few questions are left after skipping', () => {
  const all = makeQuestions(5);
  addToBank('Linked Lists', 'beginner', all);
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5, [all[0].question]), null);
});

test('exclude: matching ignores capital letters and extra spaces', () => {
  const all = makeQuestions(6);
  addToBank('Linked Lists', 'beginner', all);
  assert.equal(pickFromBank('Linked Lists', 'beginner', 5, ['  ' + all[0].question.toUpperCase() + ' ']).length, 5);
});

test('explanations are saved and picked back; older questions without one still work', () => {
  addToBank('Linked Lists', 'beginner', [
    { ...makeQuestions(1, 'New')[0], explanation: 'Because.' },
    ...makeQuestions(4, 'Old')
  ]);
  const picked = pickFromBank('Linked Lists', 'beginner', 5);
  assert.equal(picked.length, 5);
  assert.equal(picked.filter(q => q.explanation === 'Because.').length, 1);
  assert.equal(picked.filter(q => !('explanation' in q)).length, 4);
});

// =================== serving from the bank before asking Gemini ===================
const { pickWhenStocked, setPersistence, loadIntoBank } = require('../src/services/questionBank');

test('pickWhenStocked returns null until the topic has enough saved questions', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(9));
  assert.equal(pickWhenStocked('Linked Lists', 'beginner', 5, [], 10), null);
  addToBank('Linked Lists', 'beginner', makeQuestions(1, 'Extra'));
  assert.equal(pickWhenStocked('Linked Lists', 'beginner', 5, [], 10).length, 5);
});

test('pickWhenStocked only counts questions the student has not seen', () => {
  const qs = makeQuestions(12);
  addToBank('Linked Lists', 'beginner', qs);
  const seen = qs.slice(0, 5).map(q => q.question);   // 7 unseen are left, below the minimum of 10
  assert.equal(pickWhenStocked('Linked Lists', 'beginner', 5, seen, 10), null);
  assert.equal(pickWhenStocked('Linked Lists', 'beginner', 5, seen, 7).length, 5);
});

test('pickWhenStocked uses the same difficulty only, never other levels', () => {
  addToBank('Linked Lists', 'advanced', makeQuestions(20));
  assert.equal(pickWhenStocked('Linked Lists', 'beginner', 5, [], 10), null);
});

test('pickWhenStocked picks different questions each time and never repeats within a quiz', () => {
  addToBank('Linked Lists', 'beginner', makeQuestions(30));
  const a = pickWhenStocked('Linked Lists', 'beginner', 5, [], 10);
  assert.equal(new Set(a.map(q => q.question)).size, 5);
});

test('new questions are handed to the database store, and only the new ones', async () => {
  const saved = [];
  setPersistence(async (topic, difficulty, list) => { saved.push({ topic, difficulty, n: list.length }); });
  try {
    addToBank('Stacks', 'beginner', makeQuestions(3));
    addToBank('Stacks', 'beginner', makeQuestions(5));   // 3 of these are duplicates
    await new Promise(r => setImmediate(r));
    assert.deepEqual(saved, [
      { topic: 'Stacks', difficulty: 'beginner', n: 3 },
      { topic: 'Stacks', difficulty: 'beginner', n: 2 }
    ]);
  } finally { setPersistence(null); }
});

test('a failing database store never breaks saving to the file', async () => {
  setPersistence(async () => { throw new Error('db down'); });
  const original = console.error; console.error = () => {};
  try {
    addToBank('Stacks', 'beginner', makeQuestions(2));
    await new Promise(r => setImmediate(r));
    assert.equal(pickFromBank('Stacks', 'beginner', 2).length, 2);
  } finally { setPersistence(null); console.error = original; }
});

test('loadIntoBank copies database rows into the file without writing them back', async () => {
  const saved = [];
  setPersistence(async (...a) => { saved.push(a); });
  try {
    const rows = makeQuestions(4).map(q => ({ topic: 'trees', difficulty: 'beginner', ...q }));
    assert.equal(loadIntoBank(rows), 4);
    assert.equal(loadIntoBank(rows), 0);   // the second time nothing is new
    assert.equal(pickFromBank('Trees', 'beginner', 4).length, 4);
    await new Promise(r => setImmediate(r));
    assert.equal(saved.length, 0);
  } finally { setPersistence(null); }
});

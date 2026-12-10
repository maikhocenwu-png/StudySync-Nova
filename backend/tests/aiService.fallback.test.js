const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { settle } = require('./helpers');

// ---- a fake Gemini client: no network, no API key, no quota used ----
const calls = [];                       // every request the code sent to "Gemini"
let behave = async () => '[]';          // what the fake Gemini does on the next call
class FakeGoogleGenAI {
  constructor() {
    this.models = {
      generateContent: async (request) => {
        calls.push(request);
        return { text: await behave(request, calls.length) };
      }
    };
  }
}
const genaiPath = require.resolve('@google/genai');
require.cache[genaiPath] = { id: genaiPath, filename: genaiPath, loaded: true, exports: {
  GoogleGenAI: FakeGoogleGenAI,
  Type: { ARRAY: 'ARRAY', OBJECT: 'OBJECT', STRING: 'STRING', INTEGER: 'INTEGER' }
} };

// A throwaway question bank, so the real data file is never touched
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-fallback-'));
const bankFile = path.join(dir, 'bank.json');
process.env.QUESTION_BANK_FILE = bankFile;

const { generateQuestions } = require('../src/services/aiService');
const { addToBank } = require('../src/services/questionBank');

const { mock } = test;

test.beforeEach(() => {
  calls.length = 0;
  behave = async () => '[]';
  fs.rmSync(bankFile, { force: true });
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'model-a';
  process.env.GEMINI_FALLBACK_MODEL = 'model-b';
  mock.timers.enable({ apis: ['setTimeout'] });   // retry waits and the 12 s timeout run instantly
  mock.method(console, 'error', () => {});         // keep the test output clean
});
test.afterEach(() => { mock.timers.reset(); mock.restoreAll(); });
test.after(() => { fs.rmSync(dir, { recursive: true, force: true }); });

// helper: 5 valid questions whose correct choice text starts with "right"
const goodSet = (prefix = 'Question') =>
  Array.from({ length: 5 }, (_, i) => ({
    question: `${prefix} number ${i + 1} about linked lists?`,
    choices: [`right ${i}`, `wrong x ${i}`, `wrong y ${i}`, `wrong z ${i}`],
    correctIndex: 0
  }));

const ask = (extra = {}) =>
  settle(generateQuestions({ topicTitle: 'Linked Lists', difficulty: 'beginner', ...extra }), mock);

test('no API key: returns mock questions and never calls Gemini', async () => {
  delete process.env.GEMINI_API_KEY;
  const result = await ask();
  assert.equal(result.source, 'mock');
  assert.equal(result.questions.length, 5);
  assert.equal(calls.length, 0);
});

test('a good answer from Gemini is returned with source "gemini"', async () => {
  behave = async () => JSON.stringify(goodSet());
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(result.questions.length, 5);
  assert.equal(calls.length, 1);
});

test('shuffling the choices never loses the correct answer', async () => {
  behave = async () => JSON.stringify(goodSet());
  const { questions } = await ask();
  for (const q of questions) assert.match(q.choices[q.correctIndex], /^right/);
});

test('markdown code fences around the JSON are tolerated', async () => {
  behave = async () => '```json\n' + JSON.stringify(goodSet()) + '\n```';
  assert.equal((await ask()).source, 'gemini');
});

test('the request contains the course, topic, level, avoid-list and asks for JSON', async () => {
  behave = async () => JSON.stringify(goodSet());
  await ask({ courseCode: 'CISC 3130', courseName: 'Data Structures', difficulty: 'advanced', avoid: ['Old question?'] });
  const { contents, model, config } = calls[0];
  for (const text of ['CISC 3130', 'Data Structures', 'Linked Lists', 'advanced', 'Old question?', 'Do not repeat']) {
    assert.ok(contents.includes(text), `prompt should mention "${text}"`);
  }
  assert.equal(model, 'model-a');
  assert.equal(config.responseMimeType, 'application/json');
});

test('the request asks Gemini for a response schema: an array of {question, choices, correctIndex, explanation}', async () => {
  behave = async () => JSON.stringify(goodSet());
  await ask();
  const { responseSchema } = calls[0].config;
  assert.equal(responseSchema.type, 'ARRAY');
  assert.deepEqual(responseSchema.items.required, ['question', 'choices', 'correctIndex', 'explanation']);
  assert.equal(responseSchema.items.properties.explanation.type, 'STRING');
  assert.equal(responseSchema.items.properties.correctIndex.type, 'INTEGER');
});

test('good Gemini questions are saved to the question bank', async () => {
  behave = async () => JSON.stringify(goodSet());
  await ask();
  const stored = JSON.parse(fs.readFileSync(bankFile, 'utf8'));
  assert.equal(stored['linked lists|beginner'].length, 5);
});

test('retry: a 503 on the first attempt, then success, still gives Gemini questions', async () => {
  behave = async (_req, n) => {
    if (n === 1) throw new Error('503 UNAVAILABLE high demand');
    return JSON.stringify(goodSet());
  };
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.deepEqual(calls.map(c => c.model), ['model-a', 'model-a']);
});

test('the third attempt switches to the backup model', async () => {
  behave = async (_req, n) => {
    if (n < 3) throw new Error('503 UNAVAILABLE');
    return JSON.stringify(goodSet());
  };
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.deepEqual(calls.map(c => c.model), ['model-a', 'model-a', 'model-b']);
});

test('malformed output (3 choices instead of 4) on every attempt falls back to mock', async () => {
  const bad = goodSet().map(q => ({ ...q, choices: q.choices.slice(0, 3) }));
  behave = async () => JSON.stringify(bad);
  const result = await ask();
  assert.equal(result.source, 'mock');
  assert.equal(calls.length, 3);
});

test('text that is not JSON on every attempt falls back to mock', async () => {
  behave = async () => 'Sorry, I cannot help with that.';
  assert.equal((await ask()).source, 'mock');
});

test('a Gemini call that hangs forever is cut off by the timeout and falls back', async () => {
  behave = () => new Promise(() => {}); // never answers
  const result = await ask();
  assert.equal(result.source, 'mock');
  assert.equal(calls.length, 3);
});

test('when Gemini fails but the bank has questions, saved questions are used (source "bank")', async () => {
  addToBank('Linked Lists', 'beginner', goodSet('Saved'));
  behave = async () => { throw new Error('503 UNAVAILABLE'); };
  const result = await ask();
  assert.equal(result.source, 'bank');
  assert.equal(result.questions.length, 5);
  for (const q of result.questions) assert.match(q.choices[q.correctIndex], /^right/);
});

test('when Gemini fails and the bank is empty for that topic, mock questions are used', async () => {
  addToBank('Stacks', 'beginner', goodSet('Other topic')); // a different topic does not help
  behave = async () => { throw new Error('503 UNAVAILABLE'); };
  assert.equal((await ask()).source, 'mock');
});

// =================== keeping the good questions (salvage) ===================
const bad = (q) => ({ ...q, choices: q.choices.slice(0, 3) }); // only 3 choices = invalid

test('salvage: 3 good + 2 bad questions are kept, and the next attempt asks only for the 2 missing', async () => {
  const first = goodSet('First');
  const second = goodSet('Second').slice(0, 2);
  behave = async (_req, n) => JSON.stringify(n === 1 ? [...first.slice(0, 3), bad(first[3]), bad(first[4])] : second);
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(result.questions.length, 5);
  assert.equal(calls.length, 2);
  assert.ok(calls[1].contents.includes('Write 2 multiple-choice questions'));
  assert.ok(calls[1].contents.includes(first[0].question), 'the kept questions are listed as "do not repeat"');
});

test('salvage: a question repeated inside one answer is only kept once', async () => {
  const set = goodSet('Dup');
  behave = async (_req, n) => JSON.stringify(n === 1 ? [set[0], set[0], set[1], set[2], set[3]] : [set[4]]);
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(new Set(result.questions.map(q => q.question)).size, 5);
});

test('salvage: if Gemini never completes the set, the gap is filled from the bank (source "mixed")', async () => {
  const mine = goodSet('Mine');
  addToBank('Linked Lists', 'beginner', goodSet('Saved'));            // 5 saved questions
  behave = async (_req, n) => JSON.stringify(n === 1 ? mine.slice(0, 4) : []); // 4 good, then nothing usable
  const result = await ask();
  assert.equal(result.source, 'mixed');
  assert.equal(result.questions.length, 5);
  const texts = result.questions.map(q => q.question);
  assert.equal(new Set(texts).size, 5, 'no question appears twice');
  assert.equal(texts.filter(t => t.startsWith('Mine')).length, 4);
});

test('salvage: if the bank cannot fill the gap, the shorter Gemini quiz is returned (never mock questions)', async () => {
  const mine = goodSet('Mine');
  behave = async (_req, n) => JSON.stringify(n === 1 ? mine.slice(0, 4) : []);
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(result.questions.length, 4);
  assert.ok(result.questions.every(q => !q.question.startsWith('[Mock]')));
});

test('salvage: only 1 good question is not enough, so it falls back to mock', async () => {
  const mine = goodSet('Mine');
  behave = async (_req, n) => JSON.stringify(n === 1 ? mine.slice(0, 1) : []);
  const result = await ask();
  assert.equal(result.source, 'mock');
  assert.equal(result.questions.length, 5);
});

test('bank fallback prefers questions the student has not seen yet', async () => {
  const saved = goodSet('Saved');
  addToBank('Linked Lists', 'beginner', [...saved, ...goodSet('Extra')]);   // 10 saved questions
  behave = async () => { throw new Error('503 UNAVAILABLE'); };
  const result = await ask({ avoid: saved.map(q => q.question) });
  assert.equal(result.source, 'bank');
  assert.ok(result.questions.every(q => q.question.startsWith('Extra')));
});

test('bank fallback repeats seen questions rather than showing mock ones when nothing new is left', async () => {
  const saved = goodSet('Saved');
  addToBank('Linked Lists', 'beginner', saved);
  behave = async () => { throw new Error('503 UNAVAILABLE'); };
  const result = await ask({ avoid: saved.map(q => q.question) });
  assert.equal(result.source, 'bank');
});

// =================== explanations ===================
test('the prompt asks for an explanation per question and forbids "choice B" style wording', async () => {
  behave = async () => JSON.stringify(goodSet());
  await ask();
  const { contents } = calls[0];
  assert.ok(contents.includes('"explanation"'));
  assert.ok(contents.includes('Never refer to choices by letter or position'));
});

test('explanations survive shuffling and are returned with the questions', async () => {
  behave = async () => JSON.stringify(goodSet().map((q, i) => ({ ...q, explanation: `Because reason ${i}.` })));
  const { questions } = await ask();
  assert.deepEqual(questions.map(q => q.explanation).sort(), [0, 1, 2, 3, 4].map(i => `Because reason ${i}.`));
});

test('a question without an explanation is still accepted', async () => {
  behave = async () => JSON.stringify(goodSet());   // goodSet has no explanations
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(result.questions.length, 5);
});

test('explanations are saved in the question bank and come back when the bank is used', async () => {
  behave = async () => JSON.stringify(goodSet().map(q => ({ ...q, explanation: 'Saved reason.' })));
  await ask();
  behave = async () => { throw new Error('503 UNAVAILABLE'); };
  const result = await ask();
  assert.equal(result.source, 'bank');
  assert.ok(result.questions.every(q => q.explanation === 'Saved reason.'));
});

// =================== serving from the bank first (saves AI usage) ===================
test('a stocked topic is served from the bank and Gemini is not called', async () => {
  addToBank('Linked Lists', 'beginner', [...goodSet('Saved'), ...goodSet('More')]);   // 10 saved
  const result = await ask();
  assert.equal(result.source, 'bank');
  assert.equal(result.questions.length, 5);
  assert.equal(calls.length, 0);
});

test('a topic with too few saved questions still asks Gemini, and the bank grows', async () => {
  addToBank('Linked Lists', 'beginner', goodSet('Saved'));   // only 5 saved
  behave = async () => JSON.stringify(goodSet('Fresh'));
  const result = await ask();
  assert.equal(result.source, 'gemini');
  assert.equal(calls.length, 1);
  const stored = JSON.parse(fs.readFileSync(bankFile, 'utf8'));
  assert.equal(stored['linked lists|beginner'].length, 10);
});

test('questions the student saw recently are not served from the bank', async () => {
  const saved = goodSet('Saved');
  addToBank('Linked Lists', 'beginner', [...saved, ...goodSet('More')]);   // 10 saved, 5 already seen
  behave = async () => JSON.stringify(goodSet('Fresh'));
  const result = await ask({ avoid: saved.map(q => q.question) });
  assert.equal(result.source, 'gemini');
});

test('quizzes built from the student\'s own notes always use Gemini', async () => {
  addToBank('Linked Lists', 'beginner', [...goodSet('Saved'), ...goodSet('More')]);
  behave = async () => JSON.stringify(goodSet('FromNotes'));
  const result = await ask({ notesText: 'My notes about linked lists.' });
  assert.equal(result.source, 'gemini');
  assert.equal(calls.length, 1);
});

test('BANK_SERVE_AT=0 turns serving from the bank off', async () => {
  addToBank('Linked Lists', 'beginner', [...goodSet('Saved'), ...goodSet('More')]);
  behave = async () => JSON.stringify(goodSet('Fresh'));
  process.env.BANK_SERVE_AT = '0';
  try { assert.equal((await ask()).source, 'gemini'); }
  finally { delete process.env.BANK_SERVE_AT; }
});

test('a stocked topic is served from the bank even when there is no Gemini key', async () => {
  addToBank('Linked Lists', 'beginner', [...goodSet('Saved'), ...goodSet('More')]);
  delete process.env.GEMINI_API_KEY;
  assert.equal((await ask()).source, 'bank');
});

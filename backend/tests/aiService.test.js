const test = require('node:test');
const assert = require('node:assert/strict');
const {
  shuffleChoices, isValidQuestionSet, keepValidQuestions, safeParseJSON, mockGenerateQuestions, buildPrompt
} = require('../src/services/aiService');

const sample = { question: 'Which choice is the right one?', choices: ['a', 'b', 'c', 'd'], correctIndex: 2 };

// ---------- shuffleChoices ----------
test('shuffleChoices keeps the correct answer correct', () => {
  for (let n = 0; n < 50; n++) {
    const s = shuffleChoices(sample);
    assert.equal(s.choices[s.correctIndex], 'c');
    assert.equal(new Set(s.choices).size, 4);
  }
});

test('shuffleChoices does not change the original question object', () => {
  const copy = JSON.parse(JSON.stringify(sample));
  shuffleChoices(sample);
  assert.deepEqual(sample, copy);
});

// ---------- isValidQuestionSet (Gemini output is untrusted input) ----------
test('validator accepts a good question set', () => {
  assert.equal(isValidQuestionSet([sample]), true);
});

test('validator rejects duplicate choices', () => {
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'a', 'c', 'd'] }]), false);
});

test('validator rejects "all of the above"', () => {
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'b', 'c', 'All of the above'] }]), false);
});

test('validator rejects "none of the above"', () => {
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'b', 'c', 'None of the above'] }]), false);
});

test('validator rejects repeated questions', () => {
  assert.equal(isValidQuestionSet([sample, sample]), false);
});

test('validator rejects anything that is not a non-empty array', () => {
  assert.equal(isValidQuestionSet([]), false);
  assert.equal(isValidQuestionSet(null), false);
  assert.equal(isValidQuestionSet({ questions: [sample] }), false);
});

test('validator rejects the wrong number of choices (3 and 5)', () => {
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'b', 'c'] }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'b', 'c', 'd', 'e'] }]), false);
});

test('validator rejects a correctIndex that is out of range, negative or not an integer', () => {
  assert.equal(isValidQuestionSet([{ ...sample, correctIndex: 4 }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, correctIndex: -1 }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, correctIndex: 1.5 }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, correctIndex: '2' }]), false);
});

test('validator rejects an empty or too-short question and empty choices', () => {
  assert.equal(isValidQuestionSet([{ ...sample, question: '' }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, question: 'Why?' }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, choices: ['a', 'b', '  ', 'd'] }]), false);
});

// ---------- safeParseJSON ----------
test('safeParseJSON parses plain JSON', () => {
  assert.deepEqual(safeParseJSON('[1,2]'), [1, 2]);
});

test('safeParseJSON strips markdown code fences', () => {
  assert.deepEqual(safeParseJSON('```json\n[1,2]\n```'), [1, 2]);
});

test('safeParseJSON returns null for text that is not JSON', () => {
  assert.equal(safeParseJSON('Sorry, I cannot help'), null);
  assert.equal(safeParseJSON(undefined), null);
});

// ---------- mockGenerateQuestions ----------
test('mock questions pass the same validator as real ones', () => {
  assert.equal(isValidQuestionSet(mockGenerateQuestions('Linked Lists', 5)), true);
});

test('mock questions: the requested count, and the correct answer moves around', () => {
  const qs = mockGenerateQuestions('Stacks', 5);
  assert.equal(qs.length, 5);
  assert.ok(new Set(qs.map(q => q.correctIndex)).size > 1);
});

// ---------- buildPrompt ----------
const promptArgs = { courseLabel: 'CISC 3130 Data Structures', topicTitle: 'Trees', notes: '', difficulty: 'intermediate', count: 5, avoid: [] };

test('prompt includes course, topic, level guide and the JSON-only instruction', () => {
  const p = buildPrompt(promptArgs);
  assert.ok(p.includes('CISC 3130 Data Structures'));
  assert.ok(p.includes('Trees'));
  assert.ok(p.includes('Application')); // the intermediate guide
  assert.ok(p.includes('Return ONLY a JSON array'));
});

test('prompt only mentions notes and the avoid-list when they are given', () => {
  assert.ok(!buildPrompt(promptArgs).includes('study notes'));
  assert.ok(!buildPrompt(promptArgs).includes('Do not repeat or rephrase these earlier'));
  const p = buildPrompt({ ...promptArgs, notes: 'my notes here', avoid: ['Old question?'] });
  assert.ok(p.includes('my notes here'));
  assert.ok(p.includes('Old question?'));
});

test('an unknown difficulty falls back to the beginner guide', () => {
  assert.ok(buildPrompt({ ...promptArgs, difficulty: 'nonsense' }).includes('Recall and understanding'));
});

// ---------- keepValidQuestions ----------
const q = (n) => ({ question: `Question number ${n} is long enough?`, choices: ['a', 'b', 'c', 'd'], correctIndex: 1 });

test('keepValidQuestions: keeps the good ones and drops the bad ones', () => {
  const data = [q(1), { ...q(2), choices: ['a', 'b', 'c'] }, q(3), null, { question: 'no choices here at all' }];
  assert.deepEqual(keepValidQuestions(data).map(x => x.question), [q(1).question, q(3).question]);
});

test('keepValidQuestions: drops repeated questions, ignoring case and spaces', () => {
  const upper = { ...q(1), question: '  QUESTION NUMBER 1 IS LONG ENOUGH?  ' };
  assert.equal(keepValidQuestions([q(1), upper, q(2)]).length, 2);
});

test('keepValidQuestions: drops questions listed in exclude', () => {
  assert.deepEqual(keepValidQuestions([q(1), q(2)], [q(1).question]).map(x => x.question), [q(2).question]);
});

test('keepValidQuestions: anything that is not an array gives an empty list', () => {
  for (const bad of [null, undefined, 'text', 42, {}]) assert.deepEqual(keepValidQuestions(bad), []);
});

// ---------- explanation field ----------
test('validator: an explanation is optional but must be text when present', () => {
  assert.equal(isValidQuestionSet([{ ...sample, explanation: 'It is the right one because...' }]), true);
  assert.equal(isValidQuestionSet([sample]), true);
  assert.equal(isValidQuestionSet([{ ...sample, explanation: 42 }]), false);
  assert.equal(isValidQuestionSet([{ ...sample, explanation: ['a'] }]), false);
});

test('shuffleChoices keeps the explanation', () => {
  assert.equal(shuffleChoices({ ...sample, explanation: 'Because.' }).explanation, 'Because.');
});

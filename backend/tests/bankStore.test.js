const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { stubModule } = require('./helpers');

// Throwaway bank file and a fake database table, so no real data or database is used
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bankstore-'));
process.env.QUESTION_BANK_FILE = path.join(dir, 'bank.json');

let rows = [], created = [], synced = 0;
stubModule('../src/models/BankQuestion', {
  sync: async () => { synced++; },
  findAll: async () => rows,
  bulkCreate: async (list, opts) => { created.push({ list, opts }); }
});
const { startBankStore, saveToDatabase } = require('../src/services/bankStore');
const { addToBank, pickFromBank, setPersistence } = require('../src/services/questionBank');

test.after(() => { setPersistence(null); fs.rmSync(dir, { recursive: true, force: true }); });

test('start: creates the table, loads saved questions into the file, then saves new ones to the table', async () => {
  rows = Array.from({ length: 6 }, (_, i) => ({
    topic_key: 'graphs', difficulty: 'beginner', prompt: `Saved question ${i} about graphs?`,
    choices: ['a', 'b', 'c', 'd'], correct_index: i % 4, explanation: 'Because.'
  }));
  const info = await startBankStore();
  assert.equal(synced, 1);
  assert.deepEqual(info, { inDatabase: 6, copiedToFile: 6 });
  const picked = pickFromBank('Graphs', 'beginner', 6);
  assert.equal(picked.length, 6);
  assert.ok(picked.every(q => q.explanation === 'Because.'));
  assert.equal(created.length, 0);   // loading must not write the same rows back

  addToBank('Graphs', 'beginner', [{ question: 'A brand new question about graphs?', choices: ['a', 'b', 'c', 'd'], correctIndex: 2 }]);
  await new Promise(r => setImmediate(r));
  assert.equal(created.length, 1);
});

test('saveToDatabase writes lower-case keys, keeps the original text, and skips duplicates', async () => {
  created.length = 0;
  await saveToDatabase('  Binary Trees ', 'advanced', [
    { question: 'What Is The Height?', choices: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'Edges.' },
    { question: 'No explanation here?', choices: ['a', 'b', 'c', 'd'], correctIndex: 0 }
  ]);
  const { list, opts } = created[0];
  assert.equal(opts.ignoreDuplicates, true);
  assert.deepEqual(list[0], {
    topic_key: 'binary trees', difficulty: 'advanced', prompt_key: 'what is the height?',
    prompt: 'What Is The Height?', choices: ['a', 'b', 'c', 'd'], correct_index: 1, explanation: 'Edges.'
  });
  assert.equal(list[1].explanation, null);
});

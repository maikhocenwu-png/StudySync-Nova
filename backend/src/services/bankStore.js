const BankQuestion = require('../models/BankQuestion');
const { setPersistence, loadIntoBank } = require('./questionBank');

// Glue between the fast question-bank file and the database table.
// 1. On start: create the table if needed and copy every saved question into the file.
// 2. From then on: every new question is also written to the table.

const keyOf = (text, max) => String(text).trim().toLowerCase().slice(0, max);

async function saveToDatabase(topicTitle, difficulty, questions) {
  await BankQuestion.bulkCreate(
    questions.map(q => ({
      topic_key: keyOf(topicTitle, 200),
      difficulty,
      prompt_key: keyOf(q.question, 500),
      prompt: q.question,
      choices: q.choices,
      correct_index: q.correctIndex,
      explanation: q.explanation || null
    })),
    { ignoreDuplicates: true }   // the same question twice is skipped, not an error
  );
}

async function startBankStore() {
  await BankQuestion.sync();   // creates the table the first time, does nothing afterwards
  const rows = await BankQuestion.findAll({ raw: true });
  const added = loadIntoBank(rows.map(r => ({
    topic: r.topic_key,
    difficulty: r.difficulty,
    question: r.prompt,
    choices: r.choices,
    correctIndex: r.correct_index,
    explanation: r.explanation || undefined
  })));
  setPersistence(saveToDatabase);
  return { inDatabase: rows.length, copiedToFile: added };
}

module.exports = { startBankStore, saveToDatabase };

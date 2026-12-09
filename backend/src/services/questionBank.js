const fs = require('fs');
const path = require('path');

// The bank is a plain JSON file: { "linked lists|beginner": [ {question, choices, correctIndex}, ... ] }
const DEFAULT_BANK_FILE = path.join(__dirname, '../../data/questionBank.json');
// Tests set QUESTION_BANK_FILE so they never touch the real bank
const bankFile = () => process.env.QUESTION_BANK_FILE || DEFAULT_BANK_FILE;

const keyFor = (topicTitle, difficulty) => `${topicTitle.trim().toLowerCase()}|${difficulty}`;

function loadBank() {
  try {
    return JSON.parse(fs.readFileSync(bankFile(), 'utf8'));
  } catch {
    return {}; // no file yet, or unreadable: start empty
  }
}

function saveBank(bank) {
  fs.mkdirSync(path.dirname(bankFile()), { recursive: true });
  fs.writeFileSync(bankFile(), JSON.stringify(bank, null, 2));
}

// Save new questions, skipping any whose text is already in the bank
function addToBank(topicTitle, difficulty, questions) {
  try {
    const bank = loadBank();
    const key = keyFor(topicTitle, difficulty);
    const existing = bank[key] || [];
    const seen = new Set(existing.map(q => q.question.trim().toLowerCase()));
    for (const q of questions) {
      const id = q.question.trim().toLowerCase();
      if (!seen.has(id)) {
        existing.push({
          question: q.question,
          choices: q.choices,
          correctIndex: q.correctIndex,
          ...(q.explanation ? { explanation: q.explanation } : {}) // older saved questions have none
        });
        seen.add(id);
      }
    }
    bank[key] = existing;
    saveBank(bank);
  } catch (err) {
    console.error('Could not save to question bank:', err.message); // never break a quiz over caching
  }
}

function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pick `count` questions: same level first, then other levels of the same topic.
// Questions whose text is in `exclude` are skipped. Returns null if the bank doesn't have enough.
function pickFromBank(topicTitle, difficulty, count, exclude = []) {
  const skip = new Set(exclude.map(t => String(t).trim().toLowerCase()));
  const bank = loadBank();
  const sameLevel = bank[keyFor(topicTitle, difficulty)] || [];
  const otherLevels = ['beginner', 'intermediate', 'advanced']
    .filter(d => d !== difficulty)
    .flatMap(d => bank[keyFor(topicTitle, d)] || []);

  const pool = [...shuffled(sameLevel), ...shuffled(otherLevels)]
    .filter(item => !skip.has(item.question.trim().toLowerCase()));
  return pool.length >= count ? pool.slice(0, count) : null;
}

module.exports = { addToBank, pickFromBank };
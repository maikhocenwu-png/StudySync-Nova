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

// The file is a fast copy. The real, permanent copy lives in the database (see bankStore.js),
// because the free hosting wipes its disk on every restart. When a store is set, every NEW
// question is also handed to it.
let persist = null;
function setPersistence(fn) { persist = fn; }

// Write questions into the file, skipping any whose text is already there. Returns the new ones.
function saveQuestions(topicTitle, difficulty, questions) {
  const bank = loadBank();
  const key = keyFor(topicTitle, difficulty);
  const existing = bank[key] || [];
  const seen = new Set(existing.map(q => q.question.trim().toLowerCase()));
  const fresh = [];
  for (const q of questions) {
    const id = q.question.trim().toLowerCase();
    if (!seen.has(id)) {
      const item = {
        question: q.question,
        choices: q.choices,
        correctIndex: q.correctIndex,
        ...(q.explanation ? { explanation: q.explanation } : {}) // older saved questions have none
      };
      existing.push(item);
      fresh.push(item);
      seen.add(id);
    }
  }
  bank[key] = existing;
  saveBank(bank);
  return fresh;
}

// Save new questions, skipping any whose text is already in the bank
function addToBank(topicTitle, difficulty, questions) {
  try {
    const fresh = saveQuestions(topicTitle, difficulty, questions);
    if (persist && fresh.length) {
      Promise.resolve(persist(topicTitle, difficulty, fresh)).catch(err =>
        console.error('Could not save to the database question bank:', err.message));
    }
  } catch (err) {
    console.error('Could not save to question bank:', err.message); // never break a quiz over caching
  }
}

// Copy questions that came FROM the database into the file (no write back to the database)
function loadIntoBank(rows) {
  const groups = new Map();
  for (const r of rows) {
    const k = `${r.topic}|${r.difficulty}`;
    if (!groups.has(k)) groups.set(k, { topic: r.topic, difficulty: r.difficulty, list: [] });
    groups.get(k).list.push({ question: r.question, choices: r.choices, correctIndex: r.correctIndex, explanation: r.explanation });
  }
  let added = 0;
  for (const g of groups.values()) added += saveQuestions(g.topic, g.difficulty, g.list).length;
  return added;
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

// Used BEFORE calling Gemini. Only when this topic and level already have at least `minPool`
// questions this student has not seen, pick `count` of them (same level only, so the difficulty
// stays right). Otherwise return null, and the caller asks Gemini, which also grows the bank.
function pickWhenStocked(topicTitle, difficulty, count, exclude = [], minPool = 10) {
  const skip = new Set(exclude.map(t => String(t).trim().toLowerCase()));
  const pool = (loadBank()[keyFor(topicTitle, difficulty)] || [])
    .filter(item => !skip.has(item.question.trim().toLowerCase()));
  if (pool.length < Math.max(minPool, count)) return null;
  return shuffled(pool).slice(0, count);
}

module.exports = { addToBank, pickFromBank, pickWhenStocked, setPersistence, loadIntoBank };
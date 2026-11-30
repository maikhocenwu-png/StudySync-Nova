const { GoogleGenAI } = require('@google/genai');
const { addToBank, pickFromBank } = require('./questionBank');

// ---------- Mock generator (no network, always works) ----------
function mockGenerateQuestions(topicTitle, count = 5) {
  const correctPositions = [0, 1, 2, 3, 1];
  const questions = [];
  for (let i = 0; i < count; i++) {
    const correctIndex = correctPositions[i % correctPositions.length];
    const choices = [
      `Wrong option A about ${topicTitle}`,
      `Wrong option B about ${topicTitle}`,
      `Wrong option C about ${topicTitle}`,
      `Wrong option D about ${topicTitle}`
    ];
    choices[correctIndex] = `Correct answer about ${topicTitle}`;
    questions.push({
      question: `[Mock] Practice question ${i + 1} on ${topicTitle}`,
      choices,
      correctIndex
    });
  }
  return questions;
}

// ---------- Helpers for handling LLM output ----------
function safeParseJSON(text) {
  const cleaned = String(text).replace(/```json|```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

// Gemini output is untrusted input: check the shape AND basic quality
function isValidQuestionSet(data) {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every(
      q =>
        typeof q.question === 'string' &&
        q.question.trim().length > 10 &&
        Array.isArray(q.choices) &&
        q.choices.length === 4 &&
        q.choices.every(c => typeof c === 'string' && c.trim().length > 0) &&
        new Set(q.choices.map(c => c.trim().toLowerCase())).size === 4 &&
        !q.choices.some(c => /all of the above|none of the above/i.test(c)) &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
    ) &&
    new Set(data.map(q => q.question.trim().toLowerCase())).size === data.length
  );
}

// Shuffle the choices and move correctIndex with them (Fisher-Yates)
function shuffleChoices(q) {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...q,
    choices: order.map(i => q.choices[i]),
    correctIndex: order.indexOf(q.correctIndex)
  };
}

// ---------- Prompt ----------
const DIFFICULTY_GUIDE = {
  beginner: 'Recall and understanding: definitions, what a term means, the purpose of a concept, and simple examples.',
  intermediate: 'Application: trace a short piece of code or an example by hand, pick the right approach for a small scenario, and compare two related ideas.',
  advanced: 'Analysis within the scope of a typical undergraduate course: edge cases, time and space complexity, trade-offs between standard designs, and spotting bugs or misconceptions.'
};

function buildPrompt({ courseLabel, topicTitle, notes, difficulty, count, avoid }) {
  const guide = DIFFICULTY_GUIDE[difficulty] || DIFFICULTY_GUIDE.beginner;
  const notesPart = notes ? `\nBase the questions on these study notes:\n${notes}\n` : '';
  const avoidPart = avoid.length
    ? `\nDo not repeat or rephrase these earlier questions:\n- ${avoid.join('\n- ')}\n`
    : '';

  return `You are a university instructor writing a quiz for a student.
Course: ${courseLabel}
Topic: ${topicTitle}
Level: ${difficulty}. ${guide}

Write ${count} multiple-choice questions that test understanding, not trivia.
Requirements:
- Exactly 4 choices per question and exactly ONE clearly correct choice.
- Wrong choices must be plausible: base them on common student mistakes and misconceptions.
- All four choices must be similar in length and style. Never use "all of the above" or "none of the above".
- Each question must cover a different idea. Do not repeat or rephrase a question.
- When it helps, include a short code snippet as plain text inside the question.
- Every question must be factually correct and answerable without outside context.
- Stay within what a typical undergraduate course on this topic covers. Avoid niche or research-level material (lock-free structures, XOR lists, and similar).
- No trick questions. If you show code, ask what it outputs or what a specific change does. Only ask about a bug if there is exactly one real bug, and never make "no bug" the correct answer.
- Do not write "why must" questions whose premise is not strictly true. If another choice could also be defended, rewrite the question.
- The correct choice must not be longer than the other choices.
${notesPart}${avoidPart}
Return ONLY a JSON array, no markdown and no commentary, in exactly this shape:
[{"question":"...","choices":["...","...","...","..."],"correctIndex":0}]
correctIndex is the 0-based index of the correct choice.`;
}

// ---------- Main function the rest of the app calls ----------
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const TIMEOUT_MS = 12000;
const RETRY_WAITS_MS = [2000, 4000];

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timed out')), ms))
  ]);
}

async function generateQuestions({
  courseCode = '',
  courseName = '',
  topicTitle,
  notesText,
  difficulty = 'beginner',
  count = 5,
  avoid = []
}) {
  if (!process.env.GEMINI_API_KEY) {
    return { questions: mockGenerateQuestions(topicTitle, count), source: 'mock' };
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const notes = notesText ? notesText.slice(0, 6000) : '';
  const courseLabel = [courseCode, courseName].filter(Boolean).join(' ') || 'a college computer science course';
  const prompt = buildPrompt({ courseLabel, topicTitle, notes, difficulty, count, avoid });

  const primary = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const backup = process.env.GEMINI_FALLBACK_MODEL || primary;
  const attempts = [primary, primary, backup];

  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', temperature: 0.5 }
        }),
        TIMEOUT_MS
      );

      const parsed = safeParseJSON(response.text);
      if (!isValidQuestionSet(parsed)) {
        throw new Error('Gemini returned an unexpected format');
      }
      addToBank(topicTitle, difficulty, parsed);
      return { questions: parsed.map(shuffleChoices), source: 'gemini' };
    } catch (err) {
      console.error(`Gemini attempt ${i + 1} of ${attempts.length} (${model}) failed:`, err.message);
      if (i < attempts.length - 1) await sleep(RETRY_WAITS_MS[i]);
    }
  }

  console.error('Gemini failed on every attempt, trying the question bank');
  const banked = pickFromBank(topicTitle, difficulty, count);
  if (banked) {
    return { questions: banked.map(shuffleChoices), source: 'bank' };
  }

  console.error('Question bank is empty for this topic, using mock questions');
  return { questions: mockGenerateQuestions(topicTitle, count), source: 'mock' };
}

module.exports = {
  generateQuestions,
  mockGenerateQuestions,
  safeParseJSON,
  isValidQuestionSet,
  shuffleChoices,
  buildPrompt
};
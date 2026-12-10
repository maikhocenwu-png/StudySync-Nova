const { GoogleGenAI } = require('@google/genai');

// The AI study helper: a student asks a question and Gemini answers like a patient tutor.

const TIMEOUT_MS = 20000;
const MAX_MESSAGE = 1000;   // characters in one message
const MAX_HISTORY = 10;     // earlier messages sent along so Gemini remembers the conversation

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timed out')), ms))
  ]);
}

// The history comes from the browser, so it is untrusted: keep only well-formed recent messages
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  const clean = [];
  for (const item of history) {
    if (!item || (item.role !== 'user' && item.role !== 'model')) continue;
    if (typeof item.text !== 'string') continue;
    const text = item.text.trim().slice(0, MAX_MESSAGE);
    if (text) clean.push({ role: item.role, text });
  }
  // Gemini needs the conversation to start with the student's message
  while (clean.length && clean[0].role !== 'user') clean.shift();
  return clean.slice(-MAX_HISTORY);
}

function buildSystemPrompt(course) {
  const about = course
    ? `The student is studying ${[course.code, course.name].filter(Boolean).join(' ')}.` +
      (course.description ? ` Catalog description: ${course.description}` : '')
    : 'The student has not said which course they are studying.';
  return `You are the study helper inside StudySync Nova, an app for Brooklyn College students. ${about}
Rules:
- Explain clearly and simply, like a patient tutor. Use short paragraphs and a small example when it helps.
- Help with studying: explaining concepts, checking understanding, suggesting how to practice, and explaining why a quiz answer is right or wrong.
- If the question is not about studying or school, politely steer back to studying.
- Do not write a whole graded assignment for the student. Guide them to the answer instead.
- If you are not sure about something, say so. Never invent facts, sources or links.
- Keep answers under about 200 words unless the student asks for more.`;
}

// Returns the reply text, or null when Gemini is unavailable or gives nothing usable
async function askTutor({ message, history = [], course = null }) {
  if (!process.env.GEMINI_API_KEY) return null;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const primary = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const backup = process.env.GEMINI_FALLBACK_MODEL || primary;

  const contents = [
    ...cleanHistory(history).map(m => ({ role: m.role, parts: [{ text: m.text }] })),
    { role: 'user', parts: [{ text: String(message).slice(0, MAX_MESSAGE) }] }
  ];

  for (const model of [primary, backup]) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction: buildSystemPrompt(course), temperature: 0.4, maxOutputTokens: 800 }
        }),
        TIMEOUT_MS
      );
      const text = (response.text || '').trim();
      if (text) return text;
      throw new Error('Gemini returned an empty answer');
    } catch (err) {
      console.error(`Chat failed (${model}):`, err.message);
    }
  }
  return null;
}

module.exports = { askTutor, cleanHistory, buildSystemPrompt, MAX_MESSAGE };

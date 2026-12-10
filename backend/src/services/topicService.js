const { GoogleGenAI, Type } = require('@google/genai');
const { safeParseJSON } = require('./aiService');

// Most Brooklyn College courses have no topic list yet. When a student opens one,
// Gemini writes a short list of the main topics from the course title and catalog description.

const TIMEOUT_MS = 15000;
const MIN_TOPICS = 4;
const MAX_TOPICS = 8;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timed out')), ms))
  ]);
}

// Gemini output is untrusted: keep only sensible, unique titles, and give up if too few are left
function cleanTopics(data) {
  if (!Array.isArray(data)) return null;
  const seen = new Set();
  const topics = [];
  for (const item of data) {
    if (typeof item !== 'string') continue;
    const title = item.replace(/\s+/g, ' ').trim().replace(/[.:;]+$/, '');
    if (title.length < 3 || title.length > 60) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    topics.push(title);
  }
  return topics.length >= MIN_TOPICS ? topics.slice(0, MAX_TOPICS) : null;
}

function buildTopicPrompt({ code, name, description }) {
  const about = description ? `\nCatalog description: ${description}\n` : '\n';
  return `You are a university instructor planning study topics for a student.
Course: ${code} ${name}${about}
List ${MAX_TOPICS - 1} to ${MAX_TOPICS} main topics a student would study and be quizzed on in this course, in the order they are usually taught.
Rules:
- Each topic is a short title of 2 to 6 words in Title Case, specific to this course.
- Each topic must be something a multiple-choice quiz can test. No "Introduction" or "Review" on its own.
- Do not repeat a topic. Do not number them.
Return ONLY a JSON array of strings.`;
}

// Returns an array of topic titles, or null when Gemini is unavailable or gives nothing usable
async function generateTopics(course) {
  if (!process.env.GEMINI_API_KEY) return null;
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const primary = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const backup = process.env.GEMINI_FALLBACK_MODEL || primary;

  for (const model of [primary, backup]) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: buildTopicPrompt(course),
          config: {
            responseMimeType: 'application/json',
            responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } },
            temperature: 0.3
          }
        }),
        TIMEOUT_MS
      );
      const topics = cleanTopics(safeParseJSON(response.text));
      if (topics) return topics;
      throw new Error('Gemini returned too few usable topics');
    } catch (err) {
      console.error(`Topic generation failed (${model}):`, err.message);
    }
  }
  return null;
}

module.exports = { generateTopics, cleanTopics, buildTopicPrompt };

const { Course } = require('../models');
const { askTutor, MAX_MESSAGE } = require('../services/chatService');

// Each Gemini call costs quota, so one student may send at most 20 messages every 10 minutes.
// The counts live in memory, so they reset whenever the server restarts. That is fine for this project.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const recent = new Map(); // user id -> list of message times

function tooMany(userId, now = Date.now()) {
  const times = (recent.get(userId) || []).filter(t => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) {
    recent.set(userId, times);
    return true;
  }
  times.push(now);
  recent.set(userId, times);
  return false;
}

// POST /api/chat  body: { message, history?, courseId? }
async function chat(req, res) {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) return res.status(400).json({ error: 'Type a question first' });
    if (message.length > MAX_MESSAGE) {
      return res.status(400).json({ error: `Keep your question under ${MAX_MESSAGE} characters` });
    }
    if (tooMany(req.user.id)) {
      return res.status(429).json({ error: 'You are asking very fast. Wait a few minutes and try again.' });
    }

    let course = null;
    const courseId = Number(req.body?.courseId);
    if (Number.isInteger(courseId) && courseId > 0) {
      const row = await Course.findByPk(courseId);
      if (row) course = { code: row.code, name: row.name, description: row.description };
    }

    const reply = await askTutor({ message, history: req.body?.history, course });
    if (!reply) {
      return res.status(503).json({ error: 'The AI helper is not available right now. Try again in a minute.' });
    }
    res.json({ reply });
  } catch (err) {
    console.error('chat error:', err);
    res.status(500).json({ error: 'Could not get an answer' });
  }
}

module.exports = { chat, tooMany, recent, MAX_PER_WINDOW };

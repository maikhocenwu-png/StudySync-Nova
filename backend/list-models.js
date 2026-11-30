require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

(async () => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const pager = await ai.models.list();
  for await (const m of pager) {
    if (m.name && m.name.toLowerCase().includes('flash')) {
      console.log(m.name, '|', m.displayName);
    }
  }
})().catch(err => console.error('List failed:', err.message));
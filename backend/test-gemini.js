require('dotenv').config();
const { generateQuestions } = require('./src/services/aiService');

(async () => {
  if (!process.env.GEMINI_API_KEY) {
    console.log('No GEMINI_API_KEY found in .env, so only mock questions would be used.');
    return;
  }

  const topics = ['Linked Lists', 'Binary Search Trees', 'Recursion'];
  const levels = ['beginner', 'intermediate', 'advanced'];
  let gemini = 0;
  let mock = 0;

  for (const topic of topics) {
    for (const difficulty of levels) {
      const { questions, source } = await generateQuestions({ topicTitle: topic, difficulty });
      if (source === 'gemini') gemini++; else mock++;
      console.log(`${topic} / ${difficulty}: ${source}, ${questions.length} questions`);

      // Print one full question per topic so you can check the answer key yourself
      if (source === 'gemini' && difficulty === 'beginner') {
        const q = questions[0];
        console.log('  Q:', q.question);
        q.choices.forEach((c, i) => console.log(`   ${i === q.correctIndex ? '*' : ' '} ${i}. ${c}`));
      }
    }
  }

  console.log(`\nGemini: ${gemini}   Mock fallback: ${mock}   (of ${gemini + mock} quizzes)`);
})();
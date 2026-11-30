require('dotenv').config();
const { generateQuestions } = require('./src/services/aiService');
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  if (!process.env.GEMINI_API_KEY) {
    console.log('No GEMINI_API_KEY found in .env');
    return;
  }

  for (const difficulty of ['beginner', 'intermediate', 'advanced']) {
    const { questions, source } = await generateQuestions({
      courseCode: 'CISC 3130',
      courseName: 'Data Structures',
      topicTitle: 'Linked Lists',
      difficulty
    });
    console.log(`\n=== ${difficulty} (${source}) ===`);
    questions.forEach((q, n) => {
      console.log(`${n + 1}. ${q.question}`);
      q.choices.forEach((c, i) => console.log(`   ${i === q.correctIndex ? '*' : ' '} ${i}. ${c}`));
    });
    await sleep(5000);
  }
})();
const { Op } = require('sequelize');
const { sequelize, Quiz, Topic, Course, Question } = require('../models');
const { topicStatus } = require('../services/adaptiveService');
const { studyResources } = require('../services/resourceService');

// The questions this student most recently got wrong (or left unanswered) on one topic
async function recentMistakes(userId, topicId) {
  const rows = await Question.findAll({
    include: [{
      model: Quiz,
      where: { user_id: userId, topic_id: topicId, completed_at: { [Op.ne]: null } },
      attributes: []
    }],
    order: [['id', 'DESC']],   // newest first
    limit: 40
  });
  return rows
    .filter(q => q.user_answer_index !== q.correct_index)
    .slice(0, 5)
    .map(q => ({
      question: q.prompt,
      your_answer: q.user_answer_index === null || q.user_answer_index === undefined ? null : q.choices[q.user_answer_index],
      correct_answer: q.choices[q.correct_index],
      explanation: q.explanation || null
    }));
}

// GET /api/progress
async function getProgress(req, res) {
  try {
    const quizzes = await Quiz.findAll({
      where: { user_id: req.user.id, completed_at: { [Op.ne]: null } },
      include: [{ model: Topic, include: [Course] }],
      order: [['completed_at', 'ASC']]
    });

    // Group the scores by topic (one pass over the quizzes)
    const byTopic = new Map();
    for (const q of quizzes) {
      if (!byTopic.has(q.topic_id)) {
        byTopic.set(q.topic_id, {
          topic_id: q.topic_id,
          topic: q.Topic.title,
          course: q.Topic.Course.code,
          course_name: q.Topic.Course.name,
          scores: [],
          current_difficulty: q.difficulty
        });
      }
      const entry = byTopic.get(q.topic_id);
      entry.scores.push(q.score);
      entry.current_difficulty = q.difficulty;
    }

    const topics = [...byTopic.values()]
      .map(t => {
        const avg = t.scores.reduce((a, b) => a + b, 0) / t.scores.length;
        return {
          topic_id: t.topic_id,
          topic: t.topic,
          course: t.course,
          course_name: t.course_name,
          attempts: t.scores.length,
          average_score: Math.round(avg),
          latest_score: t.scores[t.scores.length - 1],
          current_difficulty: t.current_difficulty,
          status: topicStatus(avg)
        };
      })
      .sort((a, b) => a.average_score - b.average_score); // weakest first

    const weakest = topics.find(t => t.status !== 'strong');
    let recommendation = null;
    if (weakest) {
      let missed = [];
      try {
        missed = await recentMistakes(req.user.id, weakest.topic_id);
      } catch (err) {
        console.error('Could not load missed questions:', err); // the recommendation still works without them
      }
      recommendation = {
        topic_id: weakest.topic_id,
        topic: weakest.topic,
        reason: `Average score of ${weakest.average_score}% over ${weakest.attempts} attempt(s)`,
        missed,
        resources: studyResources(weakest.topic, weakest.course, weakest.course_name)
      };
    }

    res.json({
      topics,
      recommendation,
      message: topics.length === 0
        ? 'No completed quizzes yet'
        : recommendation ? undefined : 'All attempted topics look strong. Try a new topic.'
    });
  } catch (err) {
    console.error('Progress error:', err);
    res.status(500).json({ error: 'Could not load progress' });
  }
}

// DELETE /api/progress/topics/:topicId
// Permanently removes this student's quizzes (and their questions and answers) for one topic.
// Other students' quizzes and the saved question bank are not touched.
async function deleteTopicProgress(req, res) {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ error: 'Invalid topic id' });

    const deleted = await sequelize.transaction(async (t) => {
      const quizzes = await Quiz.findAll({ where: { user_id: req.user.id, topic_id: topicId }, attributes: ['id'], transaction: t });
      const ids = quizzes.map(q => q.id);
      if (ids.length === 0) return 0;
      await Question.destroy({ where: { quiz_id: ids }, transaction: t });
      await Quiz.destroy({ where: { id: ids }, transaction: t });
      return ids.length;
    });

    if (deleted === 0) return res.status(404).json({ error: 'No results found for this topic' });
    res.json({ deleted_quizzes: deleted, topic_id: topicId });
  } catch (err) {
    console.error('Delete progress error:', err);
    res.status(500).json({ error: 'Could not delete these results' });
  }
}

// What to tell the student about a topic, from their average score
function suggestionFor(status, average) {
  if (status === 'strong') return `You are doing well here (average ${average}%). Come back to this topic now and then to keep it fresh.`;
  if (status === 'improving') return `You are getting there (average ${average}%). Read the explanations for the questions you missed, then practice again.`;
  return `This topic needs more practice (average ${average}%). Read the explanations for the questions you missed, look at the study material, then take another quiz.`;
}

// GET /api/progress/topics/:topicId
// Every finished quiz this student took on one topic, with each question, their answer and the right answer,
// plus the questions they keep missing and what to study next.
async function getTopicHistory(req, res) {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ error: 'Invalid topic id' });

    const quizzes = await Quiz.findAll({
      where: { user_id: req.user.id, topic_id: topicId, completed_at: { [Op.ne]: null } },
      include: [{ model: Question }],
      order: [['completed_at', 'DESC'], [Question, 'id', 'ASC']]   // newest quiz first, questions in order
    });
    if (quizzes.length === 0) return res.status(404).json({ error: 'No results found for this topic' });

    const topic = await Topic.findByPk(topicId, { include: [Course] });
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const attempts = quizzes.map((q) => {
      const questions = (q.Questions || []).map((x) => {
        const answered = x.user_answer_index !== null && x.user_answer_index !== undefined;
        return {
          prompt: x.prompt,
          choices: x.choices,
          your_answer: answered ? x.user_answer_index : null,
          correct_answer: x.correct_index,
          correct: answered && x.user_answer_index === x.correct_index,
          explanation: x.explanation || null
        };
      });
      return {
        quiz_id: q.id,
        completed_at: q.completed_at,
        score: q.score,
        difficulty: q.difficulty,
        correct: questions.filter((x) => x.correct).length,
        total: questions.length,
        questions
      };
    });

    // Questions missed, newest first, each question once even if it came up in several quizzes
    const seen = new Set();
    const mistakes = [];
    for (const a of attempts) {
      for (const x of a.questions) {
        if (x.correct || seen.has(x.prompt)) continue;
        seen.add(x.prompt);
        mistakes.push({
          question: x.prompt,
          your_answer: x.your_answer === null ? null : x.choices[x.your_answer],
          correct_answer: x.choices[x.correct_answer],
          explanation: x.explanation
        });
      }
    }

    const scores = attempts.map((a) => a.score);
    const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const status = topicStatus(average);

    res.json({
      topic: { id: topic.id, title: topic.title, course_code: topic.Course ? topic.Course.code : '', course_name: topic.Course ? topic.Course.name : '' },
      summary: { attempts: attempts.length, average_score: average, best_score: Math.max(...scores), latest_score: scores[0], status },
      suggestion: suggestionFor(status, average),
      mistakes: mistakes.slice(0, 15),
      resources: studyResources(topic.title, topic.Course ? topic.Course.code : '', topic.Course ? topic.Course.name : ''),
      attempts
    });
  } catch (err) {
    console.error('Topic history error:', err);
    res.status(500).json({ error: 'Could not load your past quizzes' });
  }
}

module.exports = { getProgress, deleteTopicProgress, getTopicHistory, suggestionFor };
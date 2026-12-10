const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// The permanent copy of the question bank. Every AI-written question is saved here once,
// then reused for all students, so Gemini is only called when a topic does not have enough questions yet.
const BankQuestion = sequelize.define('BankQuestion', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  topic_key: { type: DataTypes.STRING(200), allowNull: false },   // topic title, lower case
  difficulty: { type: DataTypes.STRING(20), allowNull: false },
  prompt_key: { type: DataTypes.STRING(500), allowNull: false },  // question text, lower case: used to skip duplicates
  prompt: { type: DataTypes.TEXT, allowNull: false },
  choices: { type: DataTypes.JSONB, allowNull: false },
  correct_index: { type: DataTypes.INTEGER, allowNull: false },
  explanation: { type: DataTypes.TEXT }
}, {
  tableName: 'question_bank',
  underscored: true,
  indexes: [{ unique: true, fields: ['topic_key', 'difficulty', 'prompt_key'] }]
});

module.exports = BankQuestion;

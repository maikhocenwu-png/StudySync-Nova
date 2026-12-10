const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Course = sequelize.define('Course', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  school: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Brooklyn College' },
  code: { type: DataTypes.STRING, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  department: { type: DataTypes.STRING, allowNull: true },
  credits: { type: DataTypes.STRING(20), allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: true }
}, { tableName: 'courses', underscored: true });

module.exports = Course;

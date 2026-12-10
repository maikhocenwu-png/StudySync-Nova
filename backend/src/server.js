require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');
const authRoutes = require('./routes/auth');
const coursesRoutes = require('./routes/courses');

const app = express();
// CORS_ORIGIN (optional) limits which website may call the API, e.g. https://studysync-nova.vercel.app
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map(o => o.trim()).filter(Boolean);
// An empty value or "*" allows any website; otherwise only the listed addresses are allowed
app.use(cors(allowedOrigins.length && !allowedOrigins.includes('*') ? { origin: allowedOrigins } : {}));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok', message: 'StudySync Nova API is running' }));
app.use('/api/auth', authRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/quizzes', require('./routes/quizzes'));
app.use('/api/progress', require('./routes/progress'));
app.use('/api/chat', require('./routes/chat'));

const PORT = process.env.PORT || 5000;

sequelize.authenticate()
  .then(async () => {
    console.log('✅ Database connected');
    // Adds the explanation column to an existing database. Safe to run on every start.
    await sequelize.query('ALTER TABLE questions ADD COLUMN IF NOT EXISTS explanation TEXT');
    // Question bank: load saved questions from the database, and keep saving new ones to it
    try {
      const info = await require('./services/bankStore').startBankStore();
      console.log(`✅ Question bank ready: ${info.inDatabase} saved questions`);
    } catch (err) {
      console.error('Question bank could not start, quizzes will still work:', err.message);
    }
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('❌ Could not start server:', err);
    process.exit(1);
  });

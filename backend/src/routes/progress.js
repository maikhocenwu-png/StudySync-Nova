const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const { getProgress, deleteTopicProgress } = require('../controllers/progressController');

router.get('/', requireAuth, getProgress);
router.delete('/topics/:topicId', requireAuth, deleteTopicProgress);

module.exports = router;
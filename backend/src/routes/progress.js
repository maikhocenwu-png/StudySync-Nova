const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const { getProgress, deleteTopicProgress, getTopicHistory } = require('../controllers/progressController');

router.get('/', requireAuth, getProgress);
router.get('/topics/:topicId', requireAuth, getTopicHistory);
router.delete('/topics/:topicId', requireAuth, deleteTopicProgress);

module.exports = router;
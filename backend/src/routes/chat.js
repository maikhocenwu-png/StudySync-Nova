const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const { chat } = require('../controllers/chatController');

router.post('/', requireAuth, chat);

module.exports = router;

const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const { listCourses, courseTopics, myCourses, enroll, unenroll } = require('../controllers/courseController');

router.get('/', listCourses);

// "/mine" must come before "/:id/..." so it is not mistaken for a course id
router.get('/mine', requireAuth, myCourses);
router.post('/:id/enroll', requireAuth, enroll);
router.delete('/:id/enroll', requireAuth, unenroll);

router.get('/:id/topics', requireAuth, courseTopics);

module.exports = router;

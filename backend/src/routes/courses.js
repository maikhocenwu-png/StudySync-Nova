const express = require('express');
const router = express.Router();
const { Course, Topic } = require('../models');
const requireAuth = require('../middleware/auth');
const { myCourses, enroll, unenroll } = require('../controllers/courseController');

router.get('/', async (req, res) => res.json(await Course.findAll({ order: [['code', 'ASC']] })));

// "/mine" must come before "/:id/..." so it is not mistaken for a course id
router.get('/mine', requireAuth, myCourses);
router.post('/:id/enroll', requireAuth, enroll);
router.delete('/:id/enroll', requireAuth, unenroll);

router.get('/:id/topics', async (req, res) => res.json(await Topic.findAll({ where: { course_id: req.params.id }, order: [['id', 'ASC']] })));

module.exports = router;

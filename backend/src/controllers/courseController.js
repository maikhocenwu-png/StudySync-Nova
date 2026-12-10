const { User, Course, Topic } = require('../models');
const { generateTopics } = require('../services/topicService');

// Course ids come from the URL, so make sure they are whole numbers before using them
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/courses/mine: only the courses this student picked
async function myCourses(req, res) {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    const courses = await user.getCourses({ order: [['code', 'ASC']], joinTableAttributes: [] });
    res.json(courses);
  } catch (err) {
    console.error('myCourses error:', err);
    res.status(500).json({ error: 'Could not load your courses' });
  }
}

// POST /api/courses/:id/enroll: add a course to my list (safe to repeat)
async function enroll(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid course id' });

    const course = await Course.findByPk(id);
    if (!course) return res.status(404).json({ error: 'Course not found' });

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(401).json({ error: 'Account not found' });

    await user.addCourse(course);
    res.status(201).json({ enrolled: true, course });
  } catch (err) {
    console.error('enroll error:', err);
    res.status(500).json({ error: 'Could not add this course' });
  }
}

// DELETE /api/courses/:id/enroll: remove a course from my list.
// Quiz history is kept, because it hangs off topics and not off this list.
async function unenroll(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid course id' });

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(401).json({ error: 'Account not found' });

    await user.removeCourse(id);
    res.json({ enrolled: false, course_id: id });
  } catch (err) {
    console.error('unenroll error:', err);
    res.status(500).json({ error: 'Could not remove this course' });
  }
}

// GET /api/courses: the whole catalog. The long description is left out to keep the list small.
async function listCourses(req, res) {
  try {
    const courses = await Course.findAll({
      attributes: ['id', 'code', 'name', 'department', 'credits'],
      order: [['code', 'ASC']]
    });
    res.json(courses);
  } catch (err) {
    console.error('listCourses error:', err);
    res.status(500).json({ error: 'Could not load the courses' });
  }
}

// Two students opening the same new course at once should not create its topics twice
const inFlight = new Map();

async function createTopicsFor(course) {
  const titles = await generateTopics({ code: course.code, name: course.name, description: course.description });
  if (!titles) return null;
  await Topic.bulkCreate(titles.map((title) => ({ title, course_id: course.id })));
  return Topic.findAll({ where: { course_id: course.id }, order: [['id', 'ASC']] });
}

// GET /api/courses/:id/topics: the course's topics. A course with none gets them written by Gemini once,
// saved, and reused by every student after that.
async function courseTopics(req, res) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid course id' });

    const existing = await Topic.findAll({ where: { course_id: id }, order: [['id', 'ASC']] });
    if (existing.length > 0) return res.json(existing);

    const course = await Course.findByPk(id);
    if (!course) return res.status(404).json({ error: 'Course not found' });

    if (!inFlight.has(id)) {
      inFlight.set(id, createTopicsFor(course).finally(() => inFlight.delete(id)));
    }
    const created = await inFlight.get(id);
    if (!created) {
      return res.status(503).json({ error: 'The topics for this course could not be prepared right now. Please try again in a minute.' });
    }
    res.json(created);
  } catch (err) {
    console.error('courseTopics error:', err);
    res.status(500).json({ error: 'Could not load the topics for this course' });
  }
}

module.exports = { listCourses, courseTopics, myCourses, enroll, unenroll, parseId };

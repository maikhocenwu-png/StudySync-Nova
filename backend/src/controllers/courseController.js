const { User, Course } = require('../models');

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

module.exports = { myCourses, enroll, unenroll, parseId };

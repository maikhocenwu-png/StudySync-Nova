const { sequelize, Course, Topic } = require('./src/models');
const catalog = require('./catalog');

// Adds every course and topic from catalog.js that is not in the database yet.
// Safe to run again: nothing is duplicated and existing quiz history is untouched.
async function seed() {
  try {
    let newCourses = 0;
    let newTopics = 0;
    for (const item of catalog) {
      const [course, created] = await Course.findOrCreate({ where: { code: item.code }, defaults: { name: item.name } });
      if (created) newCourses++;
      else if (course.name !== item.name) await course.update({ name: item.name }); // use the official title
      for (const title of item.topics) {
        const [, topicCreated] = await Topic.findOrCreate({ where: { title, course_id: course.id } });
        if (topicCreated) newTopics++;
      }
    }
    console.log(`✅ Seed done: ${newCourses} new course(s), ${newTopics} new topic(s), ${catalog.length} courses in the catalog`);
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
  } finally {
    await sequelize.close();
  }
}

seed();

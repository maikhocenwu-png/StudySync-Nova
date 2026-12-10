// Writes topics ahead of time for courses that have none, using Gemini and the catalog description.
// The app already does this when a student opens a course; this script just does it in advance,
// so the topics exist before your demo and nobody waits.
//
//   node generate-topics.js --prefix MATH            every MATH course without topics
//   node generate-topics.js --prefix CISC --limit 20 at most 20 courses
//   node generate-topics.js --dept "Biology"         by department name
//   node generate-topics.js --prefix PSYC --dry-run  show what it would do, change nothing
//
// Gemini's free tier has a rate limit, so it pauses between courses. Run it for the departments you
// care about, not the whole catalog. Safe to run again: courses that already have topics are skipped.
// Needs GEMINI_API_KEY in backend/.env, and a database connection (use a hotspot, not school Wi-Fi).

require('dotenv').config();
const { Op } = require('sequelize');
const { sequelize, Course, Topic } = require('./src/models');
const { generateTopics } = require('./src/services/topicService');

const PAUSE_MS = 6000;
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const prefix = option('--prefix');
  const dept = option('--dept');
  const limit = Number(option('--limit')) || Infinity;
  const dryRun = args.includes('--dry-run');
  if (!prefix && !dept) {
    console.error('Choose what to do with --prefix MATH or --dept "Biology". Doing the whole catalog at once would take hours.');
    process.exit(1);
  }
  if (!dryRun && !process.env.GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY is not set in backend/.env');
    process.exit(1);
  }

  const where = {};
  if (prefix) where.code = { [Op.like]: `${prefix.toUpperCase()} %` };
  if (dept) where.department = dept;
  const courses = await Course.findAll({ where, order: [['code', 'ASC']] });

  const withTopics = new Set((await Topic.findAll({ attributes: ['course_id'], group: ['course_id'] })).map((t) => t.course_id));
  const todo = courses.filter((c) => !withTopics.has(c.id)).slice(0, limit);
  console.log(`${courses.length} matching course(s), ${todo.length} without topics.`);
  if (dryRun) { todo.forEach((c) => console.log(`  would do: ${c.code} ${c.name}`)); return; }

  let done = 0;
  let failed = 0;
  for (const course of todo) {
    const titles = await generateTopics({ code: course.code, name: course.name, description: course.description });
    if (!titles) {
      failed++;
      console.log(`  failed:  ${course.code} ${course.name}`);
    } else {
      await Topic.bulkCreate(titles.map((title) => ({ title, course_id: course.id })));
      done++;
      console.log(`  done:    ${course.code} ${course.name} (${titles.length} topics)`);
    }
    await sleep(PAUSE_MS);
  }
  console.log(`Finished: ${done} course(s) done, ${failed} failed. Run the same command again to retry the failed ones.`);
}

main()
  .catch((err) => console.error('Stopped:', err.message))
  .finally(() => sequelize.close());

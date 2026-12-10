// Adds every course from data/bc-catalog.json (made by fetch-bc-catalog.js) to the database.
//
//   node import-bc.js         adds missing courses and fills in department/credits/description
//   node import-bc.js --update-names   also replaces abbreviated names with the full official titles
//   node import-bc.js --sql   writes SQL files to data/sql/ instead, for the Supabase SQL editor
//                             (use this if your network blocks the database port)
//
// Safe to run again: nothing is duplicated, and the courses you already have keep their id,
// name, topics and quiz history. Only their empty department/credits/description are filled in.

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, 'data', 'bc-catalog.json');
const UPDATE_NAMES = process.argv.includes('--update-names');
// The courses in catalog.js have hand-picked names and topics: never rename those
const OWN_CODES = new Set(require('./catalog').map((c) => c.code));

function loadCatalog() {
  if (!fs.existsSync(FILE)) {
    console.error('data/bc-catalog.json is missing. Run  node fetch-bc-catalog.js  first.');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(FILE, 'utf8'));
}

// ---------- Option 1: straight into the database ----------
async function importIntoDatabase(catalog) {
  const { sequelize, Course } = require('./src/models');
  try {
    const existing = await Course.findAll();
    const byCode = new Map(existing.map((c) => [c.code, c]));

    const toCreate = [];
    let filled = 0;
    for (const row of catalog) {
      const course = byCode.get(row.code);
      if (!course) {
        toCreate.push({ school: 'Brooklyn College', code: row.code, name: row.name,
          department: row.department, credits: row.credits, description: row.description });
        continue;
      }
      const patch = {};
      if (UPDATE_NAMES && !OWN_CODES.has(row.code) && course.name !== row.name) patch.name = row.name;
      if (!course.department) patch.department = row.department;
      if (!course.credits && row.credits) patch.credits = row.credits;
      if (!course.description && row.description) patch.description = row.description;
      if (Object.keys(patch).length) { await course.update(patch); filled++; }
    }

    for (let i = 0; i < toCreate.length; i += 500) {
      await Course.bulkCreate(toCreate.slice(i, i + 500));
      console.log(`Added ${Math.min(i + 500, toCreate.length)} of ${toCreate.length} new courses`);
    }
    console.log(`Done: ${toCreate.length} new course(s), ${filled} existing course(s) updated, ${catalog.length} in the catalog.`);
  } catch (err) {
    const inner = err.parent || err.original || err;
    console.error('Import failed:', err.name, '-', inner.code || '', inner.message || err.message);
  } finally {
    await sequelize.close();
  }
}

// ---------- Option 2: SQL files for the Supabase SQL editor ----------
const sql = (s) => (s === null || s === undefined || s === '' ? 'null' : `'${String(s).replace(/'/g, "''")}'`);

function writeSqlFiles(catalog) {
  const outDir = path.join(__dirname, 'data', 'sql');
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir)) if (f.startsWith('bc-part-')) fs.unlinkSync(path.join(outDir, f));

  const PER_FILE = 800;
  const parts = Math.ceil(catalog.length / PER_FILE);
  for (let p = 0; p < parts; p++) {
    const rows = catalog.slice(p * PER_FILE, (p + 1) * PER_FILE)
      .map((c) => `  (${sql(c.code)}, ${sql(c.name)}, ${sql(c.department)}, ${sql(c.credits)})`)
      .join(',\n');
    const text =
`-- Brooklyn College catalog, part ${p + 1} of ${parts}. Safe to run more than once.
-- Run supabase-add-course-columns.sql first (only once).
with v(code, name, department, credits) as (values
${rows}
),
added as (
  insert into courses (school, code, name, department, credits, created_at, updated_at)
  select 'Brooklyn College', v.code, v.name, v.department, v.credits, now(), now()
  from v
  where not exists (select 1 from courses c where c.code = v.code)
  returning id
)
update courses set department = coalesce(courses.department, v.department),
                   credits = coalesce(courses.credits, v.credits),
                   name = case when ${UPDATE_NAMES} and courses.code not in (${[...OWN_CODES].map((c) => sql(c)).join(', ')}) then v.name else courses.name end,
                   updated_at = now()
from v
where courses.code = v.code
  and (courses.department is null or courses.credits is null
       or (${UPDATE_NAMES} and courses.name <> v.name and courses.code not in (${[...OWN_CODES].map((c) => sql(c)).join(', ')})));

select count(*) as courses_now from courses;
`;
    fs.writeFileSync(path.join(outDir, `bc-part-${p + 1}.sql`), text);
  }
  console.log(`Wrote ${parts} SQL file(s) to data/sql/. Paste them into the Supabase SQL editor one at a time, in order.`);
}

const catalog = loadCatalog();
if (process.argv.includes('--sql')) writeSqlFiles(catalog);
else importIntoDatabase(catalog);

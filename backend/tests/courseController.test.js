const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModule, fakeRes } = require('./helpers');

// ---- fake models (no database) ----
let added, removed, courseRows, userExists;
const user = {
  getCourses: async (opts) => { user.lastOpts = opts; return courseRows; },
  addCourse: async (c) => { added = c; },
  removeCourse: async (id) => { removed = id; }
};
const User = { findByPk: async () => (userExists ? user : null) };
let listArgs, courseRows2 = [];
const Course = {
  findByPk: async (id) => (id === 5 ? { id: 5, code: 'CISC 3130', name: 'Data Structures' }
    : id === 9 ? { id: 9, code: 'ACCT 2001', name: 'Principles of Accounting I', description: 'Financial accounting.' } : null),
  findAll: async (opts) => { listArgs = opts; return courseRows2; }
};
let topicRows, createdTopics, generated, generateCalls;
const Topic = {
  findAll: async ({ where }) => (topicRows[where.course_id] || []).slice(),
  bulkCreate: async (rows) => {
    createdTopics = rows;
    topicRows[rows[0].course_id] = rows.map((r, i) => ({ id: i + 1, ...r }));
  }
};
stubModule('../src/models', { User, Course, Topic });
stubModule('../src/services/topicService', {
  generateTopics: async (c) => { generateCalls++; generated = c; return generateResult; }
});
let generateResult;
const { listCourses, courseTopics, myCourses, enroll, unenroll, parseId } = require('../src/controllers/courseController');

test.beforeEach(() => {
  added = removed = undefined; courseRows = []; userExists = true;
  topicRows = {}; createdTopics = generated = undefined; generateCalls = 0; generateResult = null; courseRows2 = [];
});

const call = async (fn, params = {}) => {
  const res = fakeRes();
  await fn({ user: { id: 1 }, params }, res);
  return res;
};

test('parseId accepts whole positive numbers only', () => {
  assert.equal(parseId('5'), 5);
  for (const bad of ['0', '-2', '1.5', 'abc', '', undefined]) assert.equal(parseId(bad), null);
});

test('myCourses returns the picked courses, sorted by code', async () => {
  courseRows = [{ id: 5 }];
  const res = await call(myCourses);
  assert.deepEqual(res.body, [{ id: 5 }]);
  assert.deepEqual(user.lastOpts.order, [['code', 'ASC']]);
});

test('myCourses returns an empty list for a new student', async () => {
  const res = await call(myCourses);
  assert.deepEqual(res.body, []);
});

test('myCourses returns 401 when the account no longer exists', async () => {
  userExists = false;
  assert.equal((await call(myCourses)).statusCode, 401);
});

test('enroll adds the course and answers 201', async () => {
  const res = await call(enroll, { id: '5' });
  assert.equal(res.statusCode, 201);
  assert.equal(added.id, 5);
  assert.equal(res.body.enrolled, true);
});

test('enroll rejects a bad id with 400 and changes nothing', async () => {
  const res = await call(enroll, { id: 'abc' });
  assert.equal(res.statusCode, 400);
  assert.equal(added, undefined);
});

test('enroll returns 404 for a course that does not exist', async () => {
  const res = await call(enroll, { id: '99' });
  assert.equal(res.statusCode, 404);
  assert.equal(added, undefined);
});

test('enroll returns 401 when the account no longer exists', async () => {
  userExists = false;
  assert.equal((await call(enroll, { id: '5' })).statusCode, 401);
});

test('unenroll removes the course', async () => {
  const res = await call(unenroll, { id: '5' });
  assert.equal(res.statusCode, 200);
  assert.equal(removed, 5);
  assert.equal(res.body.enrolled, false);
});

test('unenroll rejects a bad id with 400', async () => {
  const res = await call(unenroll, { id: '-1' });
  assert.equal(res.statusCode, 400);
  assert.equal(removed, undefined);
});

test('a database error gives a 500 with a plain message', async () => {
  User.findByPk = async () => { throw new Error('db down'); };
  const origErr = console.error; console.error = () => {};
  try {
    for (const [fn, params] of [[myCourses, {}], [enroll, { id: '5' }], [unenroll, { id: '5' }]]) {
      const res = await call(fn, params);
      assert.equal(res.statusCode, 500);
      assert.ok(res.body.error);
    }
  } finally { console.error = origErr; }
});

// ---------- the whole catalog ----------
test('listCourses sends a light list without the long description, sorted by code', async () => {
  courseRows2 = [{ id: 1, code: 'ACCT 2001' }];
  const res = await call(listCourses);
  assert.deepEqual(res.body, [{ id: 1, code: 'ACCT 2001' }]);
  assert.deepEqual(listArgs.attributes, ['id', 'code', 'name', 'department', 'credits']);
  assert.deepEqual(listArgs.order, [['code', 'ASC']]);
});

// ---------- topics, written by Gemini the first time a course is opened ----------
test('courseTopics returns saved topics without calling Gemini', async () => {
  topicRows[5] = [{ id: 1, title: 'Trees' }];
  const res = await call(courseTopics, { id: '5' });
  assert.deepEqual(res.body, [{ id: 1, title: 'Trees' }]);
  assert.equal(generateCalls, 0);
});

test('courseTopics rejects a bad id and an unknown course', async () => {
  assert.equal((await call(courseTopics, { id: 'abc' })).statusCode, 400);
  assert.equal((await call(courseTopics, { id: '404' })).statusCode, 404);
});

test('a course with no topics gets them from Gemini, saved once, with the catalog description', async () => {
  generateResult = ['Journal Entries', 'Adjusting Entries', 'Financial Statements', 'Cash Controls'];
  const res = await call(courseTopics, { id: '9' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.length, 4);
  assert.equal(generated.description, 'Financial accounting.');
  assert.deepEqual(createdTopics[0], { title: 'Journal Entries', course_id: 9 });
});

test('two students opening the same new course at once only trigger one Gemini call', async () => {
  generateResult = ['A topic', 'Another topic', 'Third topic', 'Fourth topic'];
  const [a, b] = await Promise.all([call(courseTopics, { id: '9' }), call(courseTopics, { id: '9' })]);
  assert.equal(a.statusCode, 200);
  assert.equal(b.statusCode, 200);
  assert.equal(generateCalls, 1);
});

test('if Gemini cannot write topics, the student gets a clear message and nothing is saved', async () => {
  generateResult = null;
  const res = await call(courseTopics, { id: '9' });
  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /try again/i);
  assert.equal(createdTopics, undefined);
});

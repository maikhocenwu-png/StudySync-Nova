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
const Course = { findByPk: async (id) => (id === 5 ? { id: 5, code: 'CISC 3130', name: 'Data Structures' } : null) };
stubModule('../src/models', { User, Course });
const { myCourses, enroll, unenroll, parseId } = require('../src/controllers/courseController');

test.beforeEach(() => { added = removed = undefined; courseRows = []; userExists = true; });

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

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { stubModule, fakeRes } = require('./helpers');

process.env.JWT_SECRET = 'test-secret';

// ---- a fake in-memory "database" (no Supabase needed) ----
let users = [];
let dbDown = false;
let lastFindByPk = null;
const User = {
  findOne: async ({ where }) => {
    if (dbDown) throw new Error('db down');
    return users.find(u => u.email === where.email) || null;
  },
  create: async (data) => {
    const user = { id: users.length + 1, ...data };
    users.push(user);
    return user;
  },
  findByPk: async (id, options) => { lastFindByPk = { id, options }; return users.find(u => u.id === id) || null; }
};
stubModule('../src/models', { User });
const { register, login, me } = require('../src/controllers/authController');

test.beforeEach(() => { users = []; dbDown = false; });

const call = async (fn, body) => {
  const res = fakeRes();
  await fn({ body }, res);
  return res;
};

// ---------- register ----------
test('register: missing fields returns 400', async () => {
  const res = await call(register, { email: 'a@b.com', password: 'longenough1' });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, 'All fields required');
});

test('register: password shorter than 8 characters returns 400', async () => {
  const res = await call(register, { name: 'Ann', email: 'a@b.com', password: '1234567' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /at least 8/);
});

test('register: password of exactly 8 characters is accepted (boundary)', async () => {
  const res = await call(register, { name: 'Ann', email: 'a@b.com', password: '12345678' });
  assert.equal(res.statusCode, 201);
});

test('register: success returns a valid token and never exposes the password hash', async () => {
  const res = await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  assert.equal(res.statusCode, 201);
  assert.equal(jwt.verify(res.body.token, 'test-secret').email, 'a@b.com');
  assert.deepEqual(Object.keys(res.body.user).sort(), ['email', 'id', 'name']);
});

test('register: the stored password is a bcrypt hash, not the plain text', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  assert.notEqual(users[0].password_hash, 'password123');
  assert.equal(await bcrypt.compare('password123', users[0].password_hash), true);
});

test('register: an already registered email returns 409', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  const res = await call(register, { name: 'Ann 2', email: 'a@b.com', password: 'password456' });
  assert.equal(res.statusCode, 409);
  assert.equal(users.length, 1);
});

test('register: a database failure returns 500 instead of crashing', async (t) => {
  t.mock.method(console, 'error', () => {});
  dbDown = true;
  const res = await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  assert.equal(res.statusCode, 500);
});

// ---------- login ----------
test('login: missing fields returns 400', async () => {
  const res = await call(login, { email: 'a@b.com' });
  assert.equal(res.statusCode, 400);
});

test('login: correct credentials return a token', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  const res = await call(login, { email: 'a@b.com', password: 'password123' });
  assert.equal(res.statusCode, 200);
  assert.equal(jwt.verify(res.body.token, 'test-secret').id, users[0].id);
});

test('login: wrong password returns 401', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  const res = await call(login, { email: 'a@b.com', password: 'wrong-password' });
  assert.equal(res.statusCode, 401);
});

test('login: unknown email returns the SAME 401 message (does not reveal which emails exist)', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  const wrongPassword = await call(login, { email: 'a@b.com', password: 'nope-nope-nope' });
  const unknownEmail = await call(login, { email: 'nobody@b.com', password: 'password123' });
  assert.equal(unknownEmail.statusCode, 401);
  assert.equal(unknownEmail.body.error, wrongPassword.body.error);
});

test('login: a database failure returns 500 instead of crashing', async (t) => {
  t.mock.method(console, 'error', () => {});
  dbDown = true;
  const res = await call(login, { email: 'a@b.com', password: 'password123' });
  assert.equal(res.statusCode, 500);
});

// ---------- me ----------
test('me: returns the logged-in user and never asks for the password hash', async () => {
  await call(register, { name: 'Ann', email: 'a@b.com', password: 'password123' });
  const res = fakeRes();
  await me({ user: { id: users[0].id } }, res);
  assert.equal(res.body.email, 'a@b.com');
  assert.ok(!lastFindByPk.options.attributes.includes('password_hash'));
});

// ---------- register: confirm password ----------
test('register: mismatched confirm_password returns 400 and creates nothing', async () => {
  const res = await call(register, { name: 'A', email: 'm@b.com', password: 'longenough1', confirm_password: 'different123' });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, 'Passwords do not match');
  assert.equal(users.length, 0);
});

test('register: matching confirm_password succeeds', async () => {
  const res = await call(register, { name: 'A', email: 'm2@b.com', password: 'longenough1', confirm_password: 'longenough1' });
  assert.equal(res.statusCode, 201);
});

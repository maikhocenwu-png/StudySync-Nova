const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { fakeRes } = require('./helpers');

process.env.JWT_SECRET = 'test-secret';
const requireAuth = require('../src/middleware/auth');

// Run the middleware and report what it did
function run(headers) {
  const req = { headers };
  const res = fakeRes();
  let nextCalled = false;
  requireAuth(req, res, () => { nextCalled = true; });
  return { req, res, nextCalled };
}

test('rejects a request with no Authorization header', () => {
  const { res, nextCalled } = run({});
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'No token provided');
  assert.equal(nextCalled, false);
});

test('rejects a header that is not "Bearer <token>"', () => {
  const { res, nextCalled } = run({ authorization: 'Basic abc123' });
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('rejects a garbage token', () => {
  const { res, nextCalled } = run({ authorization: 'Bearer not.a.token' });
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Invalid or expired token');
  assert.equal(nextCalled, false);
});

test('rejects an expired token', () => {
  const expired = jwt.sign({ id: 1 }, 'test-secret', { expiresIn: -10 });
  const { res, nextCalled } = run({ authorization: `Bearer ${expired}` });
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('rejects a token signed with the wrong secret', () => {
  const forged = jwt.sign({ id: 1 }, 'some-other-secret');
  const { res, nextCalled } = run({ authorization: `Bearer ${forged}` });
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('accepts a valid token, sets req.user and calls next()', () => {
  const token = jwt.sign({ id: 42, email: 'a@b.com' }, 'test-secret');
  const { req, res, nextCalled } = run({ authorization: `Bearer ${token}` });
  assert.equal(nextCalled, true);
  assert.equal(req.user.id, 42);
  assert.equal(res.statusCode, 200); // nothing was sent back
});

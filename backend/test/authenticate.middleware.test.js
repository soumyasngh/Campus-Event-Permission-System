import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';

const TEST_SECRET = 'middleware-test-secret';
const originalSecret = process.env.JWT_SECRET;

before(() => { process.env.JWT_SECRET = TEST_SECRET; });
after(() => {
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
});

const makeRequest = (authorization) => ({
  headers: authorization === undefined ? {} : { authorization },
});

const runMiddleware = async (middleware, req) => {
  let status;
  let body;
  let nextError;
  let nextCalled = false;
  const res = {
    status(value) { status = value; return this; },
    json(value) { body = value; return this; },
  };

  await middleware(req, res, (error) => {
    nextCalled = true;
    nextError = error;
  });
  return { req, status, body, nextCalled, nextError };
};

const userModelFor = (user) => ({
  findById(id) {
    return {
      select(fields) {
        assert.equal(fields, 'name email role status');
        assert.equal(id, 'user-123');
        return Promise.resolve(user);
      },
    };
  },
});

describe('authenticate middleware', () => {
  it('rejects a missing Authorization header', async () => {
    const result = await runMiddleware(createAuthenticateMiddleware(), makeRequest());
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { success: false, message: 'Authentication required.', errors: [] });
  });

  it('rejects an Authorization header without Bearer format', async () => {
    const result = await runMiddleware(createAuthenticateMiddleware(), makeRequest('Basic abc'));
    assert.equal(result.status, 401);
  });

  it('rejects an invalid JWT', async () => {
    const result = await runMiddleware(createAuthenticateMiddleware(), makeRequest('Bearer malformed'));
    assert.equal(result.status, 401);
  });

  it('rejects an expired JWT', async () => {
    const token = jwt.sign({ sub: 'user-123' }, TEST_SECRET, { expiresIn: -1 });
    const result = await runMiddleware(createAuthenticateMiddleware(), makeRequest(`Bearer ${token}`));
    assert.equal(result.status, 401);
  });

  it('rejects a token referencing a nonexistent user', async () => {
    const token = jwt.sign({ sub: 'user-123' }, TEST_SECRET);
    const result = await runMiddleware(
      createAuthenticateMiddleware({ userModel: userModelFor(null) }),
      makeRequest(`Bearer ${token}`),
    );
    assert.equal(result.status, 401);
  });

  it('rejects a token referencing an inactive user', async () => {
    const token = jwt.sign({ sub: 'user-123' }, TEST_SECRET);
    const result = await runMiddleware(
      createAuthenticateMiddleware({ userModel: userModelFor({ _id: 'user-123', status: 'INACTIVE' }) }),
      makeRequest(`Bearer ${token}`),
    );
    assert.equal(result.status, 401);
  });

  it('attaches safe user fields for a valid active user', async () => {
    const token = jwt.sign({ sub: 'user-123', role: 'STUDENT' }, TEST_SECRET);
    const result = await runMiddleware(
      createAuthenticateMiddleware({
        userModel: userModelFor({
          _id: 'user-123',
          name: 'Test Student',
          email: 'student@example.test',
          role: 'STUDENT',
          status: 'ACTIVE',
          password: 'must-not-be-exposed',
        }),
      }),
      makeRequest(`Bearer ${token}`),
    );

    assert.equal(result.nextCalled, true);
    assert.deepEqual(result.req.user, {
      id: 'user-123',
      name: 'Test Student',
      email: 'student@example.test',
      role: 'STUDENT',
      status: 'ACTIVE',
    });
    assert.equal('password' in result.req.user, false);
  });
});

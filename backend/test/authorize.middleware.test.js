import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { USER_ROLES } from '../src/models/user.model.js';
import authorize from '../src/features/auth/authorize.middleware.js';

const runMiddleware = (middleware, req) => {
  let status;
  let body;
  let nextCalled = false;
  const res = {
    status(value) { status = value; return this; },
    json(value) { body = value; return this; },
  };

  middleware(req, res, () => { nextCalled = true; });
  return { status, body, nextCalled };
};

describe('role authorization middleware', () => {
  it('returns 401 when req.user is missing', () => {
    const result = runMiddleware(authorize('STUDENT'), {});
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { success: false, message: 'Authentication required.', errors: [] });
    assert.equal(result.nextCalled, false);
  });

  it('allows a user whose role is listed', () => {
    const result = runMiddleware(authorize('STUDENT'), { user: { role: 'STUDENT' } });
    assert.equal(result.nextCalled, true);
    assert.equal(result.status, undefined);
  });

  it('returns 403 when an authenticated user has a disallowed role', () => {
    const result = runMiddleware(authorize('HOD'), { user: { role: 'STUDENT' } });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      success: false,
      message: 'You do not have permission to access this resource.',
      errors: [],
    });
    assert.equal(result.nextCalled, false);
  });

  it('allows any of multiple roles', () => {
    const result = runMiddleware(authorize(['HOD', 'ADMIN']), { user: { role: 'ADMIN' } });
    assert.equal(result.nextCalled, true);
  });

  it('matches every defined role', () => {
    for (const role of USER_ROLES) {
      const result = runMiddleware(authorize(role), { user: { role } });
      assert.equal(result.nextCalled, true, `${role} should be accepted when explicitly allowed`);
    }
  });
});

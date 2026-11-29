import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clearStoredSession, loginWithCredentials, readStoredSession, SESSION_STORAGE_KEY } from '../src/services/auth.js';
import { getRoleRoute } from '../src/utils/roleRoutes.js';
import { validateLoginCredentials } from '../src/utils/loginValidation.js';

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    has: (key) => values.has(key),
  };
};

describe('login frontend behavior', () => {
  it('validates required fields and email format', () => {
    assert.equal(validateLoginCredentials('', ''), 'Enter your email address and password.');
    assert.equal(validateLoginCredentials('student@college', 'password'), 'Enter a valid email address.');
    assert.equal(validateLoginCredentials(' student@college.edu ', 'password'), null);
  });

  it('submits the backend contract and stores only the token and safe user fields', async () => {
    const storage = memoryStorage();
    let request;
    const client = { post: async (...args) => {
      request = args;
      return { data: { success: true, message: 'Login successful', data: {
        token: 'jwt-token',
        user: { id: 'user-1', name: 'A Student', email: 'student@college.edu', role: 'STUDENT', password: 'never-store' },
      } } };
    } };

    const session = await loginWithCredentials({ email: 'student@college.edu', password: 'secret', client, storage });
    assert.deepEqual(request, ['/auth/login', { email: 'student@college.edu', password: 'secret' }]);
    assert.deepEqual(session, {
      token: 'jwt-token',
      user: { id: 'user-1', name: 'A Student', email: 'student@college.edu', role: 'STUDENT' },
    });
    assert.equal(storage.getItem(SESSION_STORAGE_KEY).includes('secret'), false);
    assert.equal(storage.getItem(SESSION_STORAGE_KEY).includes('never-store'), false);

    assert.deepEqual(readStoredSession(storage), session);
    clearStoredSession(storage);
    assert.equal(readStoredSession(storage), null);

    const nextLogin = await loginWithCredentials({
      email: 'hod@college.edu',
      password: 'another-secret',
      client: { post: async () => ({ data: { success: true, data: {
        token: 'next-jwt',
        user: { id: 'user-2', name: 'Department HOD', email: 'hod@college.edu', role: 'HOD' },
      } } }) },
      storage,
    });
    assert.equal(getRoleRoute(nextLogin.user.role), '/hod');
    assert.equal(readStoredSession(storage).token, 'next-jwt');
  });

  it('does not persist sessions for incorrect-password or nonexistent-account failures', async () => {
    const storage = memoryStorage();
    for (const accountScenario of ['incorrect password', 'nonexistent account']) {
      const client = { post: async () => { throw Object.assign(new Error('Invalid email or password.'), { scenario: accountScenario, response: { status: 401, data: { success: false, message: 'Invalid email or password.' } } }); } };
      await assert.rejects(loginWithCredentials({ email: `${accountScenario.replace(' ', '.')}@college.edu`, password: 'wrong', client, storage }));
      assert.equal(storage.has(SESSION_STORAGE_KEY), false);
    }
  });

  it('surfaces network failures without persisting a session', async () => {
    const storage = memoryStorage();
    const client = { post: async () => { throw new Error('Network Error'); } };
    await assert.rejects(loginWithCredentials({ email: 'student@college.edu', password: 'secret', client, storage }), /Network Error/);
    assert.equal(storage.has(SESSION_STORAGE_KEY), false);
  });

  it('maps every backend role to its existing route', () => {
    assert.deepEqual({
      STUDENT: getRoleRoute('STUDENT'),
      TEACHER_GUARDIAN: getRoleRoute('TEACHER_GUARDIAN'),
      HOD: getRoleRoute('HOD'),
      SUBJECT_TEACHER: getRoleRoute('SUBJECT_TEACHER'),
      ADMIN: getRoleRoute('ADMIN'),
    }, {
      STUDENT: '/student',
      TEACHER_GUARDIAN: '/teacher-guardian',
      HOD: '/hod',
      SUBJECT_TEACHER: '/subject-teacher',
      ADMIN: '/admin',
    });
    assert.equal(getRoleRoute('UNKNOWN'), null);
  });
});

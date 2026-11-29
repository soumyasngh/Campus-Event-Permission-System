import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getLoginRedirect,
  getProtectedRouteRedirect,
  getRoleRoute,
  getUnknownRouteRedirect,
  ROLE_ROUTES,
} from '../src/utils/roleRoutes.js';

const sessionFor = (role) => ({ token: 'test-token', user: { id: 'test-user', role } });

describe('frontend protected route decisions', () => {
  it('sends unauthenticated users from every protected role route to login and preserves the destination', () => {
    for (const [role, path] of Object.entries(ROLE_ROUTES)) {
      const location = { pathname: path, search: '?tab=applications', hash: '#latest' };
      assert.deepEqual(getProtectedRouteRedirect({ session: null, allowedRole: role, location }), {
        to: '/login',
        replace: true,
        state: { from: location },
      });
    }
  });

  it('allows a student on the student route and redirects wrong-role access to the user landing route', () => {
    assert.equal(getProtectedRouteRedirect({ session: sessionFor('STUDENT'), allowedRole: 'STUDENT' }), null);
    assert.deepEqual(getProtectedRouteRedirect({ session: sessionFor('STUDENT'), allowedRole: 'HOD' }), {
      to: '/student', replace: true,
    });
    assert.deepEqual(getProtectedRouteRedirect({ session: sessionFor('HOD'), allowedRole: 'STUDENT' }), {
      to: '/hod', replace: true,
    });
  });

  it('allows TG, Subject Teacher, and Admin access only on their matching role routes', () => {
    for (const role of ['TEACHER_GUARDIAN', 'SUBJECT_TEACHER', 'ADMIN']) {
      assert.equal(getProtectedRouteRedirect({ session: sessionFor(role), allowedRole: role }), null);
    }
  });

  it('allows signed-out users on login and redirects signed-in users to their role landing page', () => {
    assert.equal(getLoginRedirect(null), null);
    for (const [role, path] of Object.entries(ROLE_ROUTES)) {
      assert.equal(getLoginRedirect(sessionFor(role)), path);
    }
  });

  it('sends unknown paths to the authenticated role landing page, or login after logout', () => {
    for (const [role, path] of Object.entries(ROLE_ROUTES)) {
      assert.equal(getUnknownRouteRedirect(sessionFor(role)), path);
    }
    assert.equal(getUnknownRouteRedirect(null), '/login');
    assert.deepEqual(getProtectedRouteRedirect({ session: null, allowedRole: 'STUDENT' }), {
      to: '/login', replace: true, state: { from: undefined },
    });
  });
});

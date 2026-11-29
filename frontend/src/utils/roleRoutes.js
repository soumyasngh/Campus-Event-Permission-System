export const ROLE_ROUTES = {
  STUDENT: '/student',
  TEACHER_GUARDIAN: '/teacher-guardian',
  HOD: '/hod',
  SUBJECT_TEACHER: '/subject-teacher',
  ADMIN: '/admin',
};

export const getRoleRoute = (role) => ROLE_ROUTES[role] ?? null;

export const getProtectedRouteRedirect = ({ session, allowedRole, location }) => {
  if (!session?.token || !session.user?.role) {
    return { to: '/login', replace: true, state: { from: location } };
  }
  if (session.user.role !== allowedRole) {
    return { to: getRoleRoute(session.user.role) ?? '/login', replace: true };
  }
  return null;
};

export const getLoginRedirect = (session) => (
  session?.token ? getRoleRoute(session.user?.role) : null
);

export const getUnknownRouteRedirect = (session) => getLoginRedirect(session) ?? '/login';

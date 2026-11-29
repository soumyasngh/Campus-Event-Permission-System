const ROLE_ROUTES = {
  STUDENT: '/student',
  TEACHER_GUARDIAN: '/teacher-guardian',
  HOD: '/hod',
  SUBJECT_TEACHER: '/subject-teacher',
  ADMIN: '/admin',
};

export const getRoleRoute = (role) => ROLE_ROUTES[role] ?? null;

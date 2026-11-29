import { Router } from 'express';
import authenticate from '../auth/authenticate.middleware.js';
import authorize from '../auth/authorize.middleware.js';
import subjectTeacherController from './subject-teacher.controller.js';
import { validateSubjectTeacherApplicationId } from './subject-teacher.validation.js';

const createSubjectTeacherRouter = ({
  authenticationMiddleware = authenticate,
  authorizationMiddleware = authorize('SUBJECT_TEACHER'),
  controller = subjectTeacherController,
} = {}) => {
  const router = Router();

  router.get('/notifications', authenticationMiddleware, authorizationMiddleware, controller.notifications);
  router.get(
    '/applications/:applicationId',
    authenticationMiddleware,
    authorizationMiddleware,
    validateSubjectTeacherApplicationId,
    controller.application,
  );
  router.patch(
    '/applications/:applicationId/attendance-considered',
    authenticationMiddleware,
    authorizationMiddleware,
    validateSubjectTeacherApplicationId,
    controller.attendanceConsidered,
  );

  return router;
};

const subjectTeacherRoutes = createSubjectTeacherRouter();

export { createSubjectTeacherRouter };
export default subjectTeacherRoutes;

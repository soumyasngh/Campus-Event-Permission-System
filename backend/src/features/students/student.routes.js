import { Router } from 'express';
import authenticate from '../auth/authenticate.middleware.js';
import authorize from '../auth/authorize.middleware.js';
import studentSearchController from './student-search.controller.js';
import { validateStudentSearchQuery } from './student-search.validation.js';

const createStudentRouter = ({
  authenticationMiddleware = authenticate,
  authorizationMiddleware = authorize('STUDENT'),
  searchController = studentSearchController,
} = {}) => {
  const router = Router();
  router.get('/search', authenticationMiddleware, authorizationMiddleware, validateStudentSearchQuery, searchController);
  return router;
};

const studentRoutes = createStudentRouter();

export { createStudentRouter };
export default studentRoutes;

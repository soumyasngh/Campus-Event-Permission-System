import { Router } from 'express';
import authenticate from '../auth/authenticate.middleware.js';
import authorize from '../auth/authorize.middleware.js';
import submitApplicationController, { createApplicationController } from './application.controller.js';
import { validateApplicationSubmission } from './application.validation.js';

const createApplicationRouter = ({
  authenticationMiddleware = authenticate,
  authorizationMiddleware = authorize('STUDENT'),
  controller = submitApplicationController,
} = {}) => {
  const router = Router();

  router.post(
    '/',
    authenticationMiddleware,
    authorizationMiddleware,
    validateApplicationSubmission,
    controller
  );

  return router;
};

const applicationRoutes = createApplicationRouter();

export { createApplicationRouter, createApplicationController };
export default applicationRoutes;

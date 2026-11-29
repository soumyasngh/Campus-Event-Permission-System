import { Router } from 'express';
import authenticate from '../auth/authenticate.middleware.js';
import authorize from '../auth/authorize.middleware.js';
import submitApplicationController, { createApplicationController } from './application.controller.js';
import { validateApplicationSubmission } from './application.validation.js';
import getTgPendingApplicationsController from './tg-pending.controller.js';
import tgDecisionController from './tg-decision.controller.js';
import { validateTgDecision } from './tg-decision.validation.js';

const createApplicationRouter = ({
  authenticationMiddleware = authenticate,
  authorizationMiddleware = authorize('STUDENT'),
  tgAuthorizationMiddleware = authorize('TEACHER_GUARDIAN'),
  controller = submitApplicationController,
  pendingApplicationsController = getTgPendingApplicationsController,
  tgDecisionApplicationController = tgDecisionController,
} = {}) => {
  const router = Router();

  router.get(
    '/tg/pending',
    authenticationMiddleware,
    tgAuthorizationMiddleware,
    pendingApplicationsController
  );

  router.patch(
    '/:applicationId/tg-decision',
    authenticationMiddleware,
    tgAuthorizationMiddleware,
    validateTgDecision,
    tgDecisionApplicationController
  );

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

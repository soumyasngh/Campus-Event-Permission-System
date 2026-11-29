import { Router } from 'express';
import authenticate from '../auth/authenticate.middleware.js';
import authorize from '../auth/authorize.middleware.js';
import submitApplicationController, { createApplicationController } from './application.controller.js';
import { validateApplicationSubmission } from './application.validation.js';
import getTgPendingApplicationsController from './tg-pending.controller.js';
import tgDecisionController from './tg-decision.controller.js';
import { validateTgDecision } from './tg-decision.validation.js';
import getHodPendingApplicationsController from './hod-pending.controller.js';
import hodDecisionController from './hod-decision.controller.js';
import { validateHodDecision } from './hod-decision.validation.js';
import getMyApplicationsController from './my-applications.controller.js';

const createApplicationRouter = ({
  authenticationMiddleware = authenticate,
  authorizationMiddleware = authorize('STUDENT'),
  tgAuthorizationMiddleware = authorize('TEACHER_GUARDIAN'),
  controller = submitApplicationController,
  pendingApplicationsController = getTgPendingApplicationsController,
  tgDecisionApplicationController = tgDecisionController,
  hodAuthorizationMiddleware = authorize('HOD'),
  hodPendingApplicationsController = getHodPendingApplicationsController,
  hodDecisionApplicationController = hodDecisionController,
  myApplicationsController = getMyApplicationsController,
} = {}) => {
  const router = Router();

  router.get(
    '/my',
    authenticationMiddleware,
    authorizationMiddleware,
    myApplicationsController
  );

  router.get(
    '/hod/pending',
    authenticationMiddleware,
    hodAuthorizationMiddleware,
    hodPendingApplicationsController
  );

  router.patch(
    '/:applicationId/hod-decision',
    authenticationMiddleware,
    hodAuthorizationMiddleware,
    validateHodDecision,
    hodDecisionApplicationController
  );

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

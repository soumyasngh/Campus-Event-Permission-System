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
import applicationDraftController from './application-draft.controller.js';
import {
  validateApplicationDraft,
  validateApplicationDraftId,
  validateDraftSubmissionBody,
} from './application-draft.validation.js';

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
  draftController = applicationDraftController,
} = {}) => {
  const router = Router();

  router.post(
    '/drafts',
    authenticationMiddleware,
    authorizationMiddleware,
    validateApplicationDraft,
    draftController.create
  );

  router.get(
    '/drafts/:applicationId',
    authenticationMiddleware,
    authorizationMiddleware,
    validateApplicationDraftId,
    draftController.get
  );

  router.patch(
    '/drafts/:applicationId',
    authenticationMiddleware,
    authorizationMiddleware,
    validateApplicationDraftId,
    validateApplicationDraft,
    draftController.update
  );

  router.post(
    '/drafts/:applicationId/submit',
    authenticationMiddleware,
    authorizationMiddleware,
    validateApplicationDraftId,
    validateDraftSubmissionBody,
    draftController.submit
  );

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

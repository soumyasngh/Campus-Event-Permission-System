import decideTgApplication from './tg-decision.service.js';

const createTgDecisionController = (decisionService = decideTgApplication) => async (req, res, next) => {
  try {
    const application = await decisionService({
      teacherGuardianUserId: req.user.id,
      applicationId: req.params.applicationId,
      ...req.body,
    });

    return res.status(200).json({
      success: true,
      message: req.body.decision === 'APPROVE'
        ? 'Application approved and forwarded to the HOD.'
        : 'Application rejected successfully.',
      data: { application },
    });
  } catch (error) {
    return next(error);
  }
};

const tgDecisionController = createTgDecisionController();

export { createTgDecisionController };
export default tgDecisionController;

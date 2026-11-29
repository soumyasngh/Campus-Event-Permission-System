import decideHodApplication from './hod-decision.service.js';

const createHodDecisionController = (decisionService = decideHodApplication) => async (req, res, next) => {
  try {
    const application = await decisionService({
      hodUserId: req.user.id,
      applicationId: req.params.applicationId,
      ...req.body,
    });
    return res.status(200).json({
      success: true,
      message: req.body.decision === 'APPROVE'
        ? 'Application approved successfully.'
        : 'Application rejected successfully.',
      data: { application },
    });
  } catch (error) {
    return next(error);
  }
};

const hodDecisionController = createHodDecisionController();

export { createHodDecisionController };
export default hodDecisionController;

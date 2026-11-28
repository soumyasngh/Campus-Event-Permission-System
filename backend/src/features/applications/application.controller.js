import submitApplication from './application.service.js';

const createApplicationController = (applicationService = submitApplication) => async (req, res, next) => {
  try {
    const application = await applicationService({
      userId: req.user.id,
      applicationData: req.body,
    });

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully.',
      data: application,
    });
  } catch (error) {
    return next(error);
  }
};

const submitApplicationController = createApplicationController();

export { createApplicationController };
export default submitApplicationController;

import getMyApplications from './my-applications.service.js';

const createMyApplicationsController = (myApplicationsService = getMyApplications) => async (req, res, next) => {
  try {
    const applications = await myApplicationsService(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Your applications were retrieved successfully.',
      data: { applications },
    });
  } catch (error) {
    return next(error);
  }
};

const getMyApplicationsController = createMyApplicationsController();

export { createMyApplicationsController };
export default getMyApplicationsController;

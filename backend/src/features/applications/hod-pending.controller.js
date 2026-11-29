import getHodPendingApplications from './hod-pending.service.js';

const createHodPendingApplicationsController = (pendingApplicationsService = getHodPendingApplications) =>
  async (req, res, next) => {
    try {
      const applications = await pendingApplicationsService(req.user.id);
      return res.status(200).json({
        success: true,
        message: 'Pending applications retrieved successfully.',
        data: { applications },
      });
    } catch (error) {
      return next(error);
    }
  };

const getHodPendingApplicationsController = createHodPendingApplicationsController();

export { createHodPendingApplicationsController };
export default getHodPendingApplicationsController;

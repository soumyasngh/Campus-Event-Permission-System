import getTgPendingApplications from './tg-pending.service.js';

const createTgPendingApplicationsController = (pendingApplicationsService = getTgPendingApplications) =>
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

const getTgPendingApplicationsController = createTgPendingApplicationsController();

export { createTgPendingApplicationsController };
export default getTgPendingApplicationsController;

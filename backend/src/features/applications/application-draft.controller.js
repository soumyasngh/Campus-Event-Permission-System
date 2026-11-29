import applicationDraftService from './application-draft.service.js';

const createApplicationDraftController = (service = applicationDraftService) => ({
  async create(req, res, next) {
    try {
      const draft = await service.create({ userId: req.user.id, draftData: req.body });
      return res.status(201).json({
        success: true,
        message: 'Draft saved successfully.',
        data: { draft },
      });
    } catch (error) {
      return next(error);
    }
  },

  async get(req, res, next) {
    try {
      const draft = await service.get({ userId: req.user.id, applicationId: req.params.applicationId });
      return res.status(200).json({
        success: true,
        message: 'Draft retrieved successfully.',
        data: { draft },
      });
    } catch (error) {
      return next(error);
    }
  },

  async update(req, res, next) {
    try {
      const draft = await service.update({
        userId: req.user.id,
        applicationId: req.params.applicationId,
        draftData: req.body,
      });
      return res.status(200).json({
        success: true,
        message: 'Draft updated successfully.',
        data: { draft },
      });
    } catch (error) {
      return next(error);
    }
  },

  async submit(req, res, next) {
    try {
      const application = await service.submit({
        userId: req.user.id,
        applicationId: req.params.applicationId,
      });
      return res.status(200).json({
        success: true,
        message: 'Application submitted successfully.',
        data: { application },
      });
    } catch (error) {
      return next(error);
    }
  },
});

const applicationDraftController = createApplicationDraftController();

export { createApplicationDraftController };
export default applicationDraftController;

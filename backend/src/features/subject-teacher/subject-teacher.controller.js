import subjectTeacherService from './subject-teacher.service.js';

const createSubjectTeacherController = (service = subjectTeacherService) => ({
  notifications: async (req, res, next) => {
    try {
      const notifications = await service.getSubjectTeacherNotifications(req.user.id);
      return res.status(200).json({
        success: true,
        message: 'Subject teacher notifications retrieved successfully.',
        data: { notifications },
      });
    } catch (error) {
      return next(error);
    }
  },
  application: async (req, res, next) => {
    try {
      const details = await service.getSubjectTeacherApplication(req.user.id, req.params.applicationId);
      return res.status(200).json({
        success: true,
        message: 'Application details retrieved successfully.',
        data: details,
      });
    } catch (error) {
      return next(error);
    }
  },
  attendanceConsidered: async (req, res, next) => {
    try {
      const result = await service.markAttendanceConsidered(req.user.id, req.params.applicationId, req.user.name);
      return res.status(200).json({
        success: true,
        message: 'Attendance has been marked as considered.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  },
});

const subjectTeacherController = createSubjectTeacherController();

export { createSubjectTeacherController };
export default subjectTeacherController;

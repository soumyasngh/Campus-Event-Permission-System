import Application from '../../models/application.model.js';
import Student from '../../models/student.model.js';

const httpError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  error.errors = [];
  return error;
};

const idString = (id) => id?.toString?.() ?? String(id);

const toStudentSummary = (student) => ({
  id: student?._id ? idString(student._id) : null,
  name: student?.user?.name ?? null,
  enrollmentNumber: student?.enrollmentNumber ?? null,
});

const toApplicationSummary = (application) => ({
  applicationId: idString(application._id),
  applicationType: application.applicationType,
  eventName: application.eventName,
  eventType: application.eventType,
  organizer: application.organizer,
  eventLocation: application.eventLocation,
  startDate: application.startDate,
  endDate: application.endDate,
  purpose: application.purpose,
  ...(application.description === undefined ? {} : { description: application.description }),
  createdAt: application.createdAt,
  status: application.status,
  ...(application.rejectionReason === undefined ? {} : { rejectionReason: application.rejectionReason }),
  creator: toStudentSummary(application.createdBy),
  participants: (application.participants ?? []).map(toStudentSummary),
});

const createMyApplicationsService = ({ studentModel = Student, applicationModel = Application } = {}) =>
  async (userId) => {
    const student = await studentModel
      .findOne({ user: userId, isActive: true })
      .select('_id')
      .lean();

    if (!student) throw httpError('An active Student record is required to view applications.', 403);

    const applications = await applicationModel
      .find({ createdBy: student._id })
      .select('applicationType eventName eventType organizer eventLocation startDate endDate purpose description createdAt status rejectionReason createdBy participants')
      .populate({
        path: 'createdBy',
        select: 'enrollmentNumber user',
        populate: { path: 'user', select: 'name' },
      })
      .populate({
        path: 'participants',
        select: 'enrollmentNumber user',
        populate: { path: 'user', select: 'name' },
      })
      .sort({ createdAt: -1 })
      .lean();

    return applications.map(toApplicationSummary);
  };

const getMyApplications = createMyApplicationsService();

export { createMyApplicationsService };
export default getMyApplications;

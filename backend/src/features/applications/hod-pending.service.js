import Application from '../../models/application.model.js';
import ClassSection from '../../models/class-section.model.js';
import Department from '../../models/department.model.js';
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

const toPendingApplication = (application) => ({
  applicationId: idString(application._id),
  status: application.status,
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
  creator: toStudentSummary(application.createdBy),
  participants: (application.participants ?? []).map(toStudentSummary),
});

const createHodPendingApplicationsService = ({
  departmentModel = Department,
  classSectionModel = ClassSection,
  studentModel = Student,
  applicationModel = Application,
} = {}) => async (hodUserId) => {
  const department = await departmentModel
    .findOne({ hod: hodUserId, isActive: true })
    .select('_id')
    .lean();

  if (!department) throw httpError('HOD is not assigned to an active department.', 403);

  const classSections = await classSectionModel
    .find({ department: department._id, isActive: true })
    .select('_id')
    .lean();
  const classSectionIds = classSections.map(({ _id }) => _id);
  if (classSectionIds.length === 0) return [];

  const creatorStudents = await studentModel
    .find({ classSection: { $in: classSectionIds }, isActive: true })
    .select('_id')
    .lean();
  const creatorIds = creatorStudents.map(({ _id }) => _id);
  if (creatorIds.length === 0) return [];

  const applications = await applicationModel
    .find({ createdBy: { $in: creatorIds }, status: 'PENDING_HOD' })
    .select('status applicationType eventName eventType organizer eventLocation startDate endDate purpose description createdAt createdBy participants')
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

  return applications.map(toPendingApplication);
};

const getHodPendingApplications = createHodPendingApplicationsService();

export { createHodPendingApplicationsService };
export default getHodPendingApplications;

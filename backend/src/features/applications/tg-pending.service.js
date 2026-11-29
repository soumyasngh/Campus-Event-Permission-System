import Application from '../../models/application.model.js';
import ClassSection from '../../models/class-section.model.js';
import Student from '../../models/student.model.js';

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

const createTgPendingApplicationsService = ({
  classSectionModel = ClassSection,
  studentModel = Student,
  applicationModel = Application,
} = {}) => async (teacherGuardianUserId) => {
  const assignedClassSections = await classSectionModel
    .find({ teacherGuardian: teacherGuardianUserId, isActive: true })
    .select('_id')
    .lean();
  const classSectionIds = assignedClassSections.map((classSection) => classSection._id);

  if (classSectionIds.length === 0) return [];

  const creatorStudents = await studentModel
    .find({ classSection: { $in: classSectionIds } })
    .select('_id')
    .lean();
  const creatorStudentIds = creatorStudents.map((student) => student._id);

  if (creatorStudentIds.length === 0) return [];

  const applications = await applicationModel
    .find({
      createdBy: { $in: creatorStudentIds },
      status: 'PENDING_TG',
    })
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

const getTgPendingApplications = createTgPendingApplicationsService();

export { createTgPendingApplicationsService };
export default getTgPendingApplications;

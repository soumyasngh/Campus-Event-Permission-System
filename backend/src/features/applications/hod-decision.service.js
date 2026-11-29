import mongoose from 'mongoose';
import Application from '../../models/application.model.js';
import ClassSection from '../../models/class-section.model.js';
import Department from '../../models/department.model.js';
import Student from '../../models/student.model.js';
import createSubjectTeacherNotifications from '../subject-teacher/notification-creation.service.js';

const httpError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  error.errors = [];
  return error;
};

const idString = (id) => id?.toString?.() ?? String(id);
const runMongooseTransaction = async (operation) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } finally {
    await session.endSession();
  }
};

const toApplicationResponse = (application) => ({
  applicationId: idString(application._id),
  status: application.status,
  ...(application.rejectionReason === undefined ? {} : { rejectionReason: application.rejectionReason }),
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
  updatedAt: application.updatedAt,
});

const createHodDecisionService = ({
  departmentModel = Department,
  classSectionModel = ClassSection,
  studentModel = Student,
  applicationModel = Application,
  notificationService = createSubjectTeacherNotifications,
  transactionRunner = runMongooseTransaction,
} = {}) => async ({ hodUserId, applicationId, decision, rejectionReason }) => {
  const department = await departmentModel
    .findOne({ hod: hodUserId, isActive: true })
    .select('_id')
    .lean();
  if (!department) throw httpError('HOD is not assigned to an active department.', 403);

  const sections = await classSectionModel
    .find({ department: department._id, isActive: true })
    .select('_id')
    .lean();
  const sectionIds = sections.map(({ _id }) => _id);
  if (sectionIds.length === 0) throw httpError('Application not found or not available for your review.', 404);

  const students = await studentModel
    .find({ classSection: { $in: sectionIds }, isActive: true })
    .select('_id')
    .lean();
  const creatorIds = students.map(({ _id }) => _id);
  if (creatorIds.length === 0) throw httpError('Application not found or not available for your review.', 404);

  const update = decision === 'APPROVE'
    ? { $set: { status: 'APPROVED' }, $unset: { rejectionReason: 1 } }
    : { $set: { status: 'REJECTED', rejectionReason: rejectionReason.trim() } };

  let updated = null;
  const updateApplication = async (session) => {
    let updateQuery = applicationModel.findOneAndUpdate(
      { _id: applicationId, createdBy: { $in: creatorIds }, status: 'PENDING_HOD' },
      update,
      { new: true, runValidators: true, ...(session ? { session } : {}) },
    );
    if (session) updateQuery = updateQuery.session(session);
    updated = await updateQuery
      .select('status rejectionReason applicationType eventName eventType organizer eventLocation startDate endDate purpose description createdAt updatedAt createdBy');

    return updated;
  };

  if (decision === 'APPROVE') {
    await transactionRunner(async (session) => {
      updated = await updateApplication(session);
      if (!updated) return;
      await notificationService({
        applicationId: updated._id,
        creatorStudentId: updated.createdBy,
        departmentId: department._id,
        session,
      });
    });
  } else {
    updated = await updateApplication(null);
  }

  if (updated) return toApplicationResponse(updated);

  const existingOwnedApplication = await applicationModel
    .findOne({ _id: applicationId, createdBy: { $in: creatorIds } })
    .select('status');
  if (existingOwnedApplication) {
    throw httpError('Application is no longer pending for your review.', 409);
  }
  throw httpError('Application not found or not available for your review.', 404);
};

const decideHodApplication = createHodDecisionService();

export { createHodDecisionService };
export default decideHodApplication;

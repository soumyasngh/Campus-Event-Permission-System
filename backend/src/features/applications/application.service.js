import Application from '../../models/application.model.js';
import Student from '../../models/student.model.js';

const httpError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  error.errors = [];
  return error;
};

const idString = (id) => id?.toString?.() ?? String(id);

const createApplicationService = ({
  studentModel = Student,
  applicationModel = Application,
} = {}) => async ({ userId, applicationData }) => {
  const creator = await studentModel
    .findOne({ user: userId, isActive: true })
    .select('_id');

  if (!creator) {
    throw httpError('An active Student record is required to submit an application.', 403);
  }

  const creatorId = idString(creator._id).toLowerCase();
  let participantIds;

  if (applicationData.applicationType === 'INDIVIDUAL') {
    const includesOtherStudent = applicationData.participants.some(
      (participantId) => participantId !== creatorId
    );

    if (includesOtherStudent) {
      throw httpError('Individual applications can include only the creator.', 400);
    }

    participantIds = [creatorId];
  } else {
    participantIds = [...new Set([creatorId, ...applicationData.participants])];

    const activeParticipants = await studentModel
      .find({ _id: { $in: participantIds }, isActive: true })
      .select('_id');
    const activeIds = new Set(activeParticipants.map((student) => idString(student._id).toLowerCase()));
    const allParticipantsAreActive = participantIds.every((participantId) => activeIds.has(participantId));

    if (!allParticipantsAreActive) {
      throw httpError('One or more participants do not exist or are inactive.', 400);
    }
  }

  const application = new applicationModel({
    ...applicationData,
    createdBy: creator._id,
    participants: participantIds,
    status: 'PENDING_TG',
  });

  return application.save();
};

const submitApplication = createApplicationService();

export { createApplicationService };
export default submitApplication;

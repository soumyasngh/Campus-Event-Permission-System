import Application from '../../models/application.model.js';
import Student from '../../models/student.model.js';
import { applicationSubmissionSchema } from './application.validation.js';

const DRAFT_FIELDS = 'applicationType status eventName eventType organizer eventLocation startDate endDate purpose description createdAt updatedAt';

const httpError = (message, status, errors = []) => {
  const error = new Error(message);
  error.status = status;
  error.errors = errors;
  return error;
};

const idString = (id) => id?.toString?.() ?? String(id);

const toDraftResponse = (application) => ({
  applicationId: idString(application._id),
  applicationType: application.applicationType,
  status: application.status,
  eventName: application.eventName ?? '',
  eventType: application.eventType ?? '',
  organizer: application.organizer ?? '',
  eventLocation: application.eventLocation ?? '',
  startDate: application.startDate ? new Date(application.startDate).toISOString().slice(0, 10) : '',
  endDate: application.endDate ? new Date(application.endDate).toISOString().slice(0, 10) : '',
  purpose: application.purpose ?? '',
  description: application.description ?? '',
  createdAt: application.createdAt,
  updatedAt: application.updatedAt,
});

const getActiveStudent = async (studentModel, userId) => {
  const student = await studentModel
    .findOne({ user: userId, isActive: true })
    .select('_id');
  if (!student) throw httpError('An active Student record is required to manage drafts.', 403);
  return student;
};

const ownedIndividualDraftFilter = ({ applicationId, studentId }) => ({
  _id: applicationId,
  createdBy: studentId,
  applicationType: 'INDIVIDUAL',
  status: 'DRAFT',
});

const throwDraftUnavailableOrConflict = async (applicationModel, applicationId, studentId) => {
  const ownedApplication = await applicationModel
    .findOne({ _id: applicationId, createdBy: studentId, applicationType: 'INDIVIDUAL' })
    .select('status')
    .lean();
  if (ownedApplication) throw httpError('Only draft applications can be changed or submitted.', 409);
  throw httpError('Draft application not found.', 404);
};

const validationErrors = (issues) => issues.map((issue) => ({
  field: issue.path.join('.'),
  message: issue.message,
}));

const toSubmissionInput = (draft) => ({
  applicationType: 'INDIVIDUAL',
  participants: [],
  eventName: draft.eventName,
  eventType: draft.eventType,
  organizer: draft.organizer,
  eventLocation: draft.eventLocation,
  ...(draft.startDate ? { startDate: new Date(draft.startDate).toISOString() } : {}),
  ...(draft.endDate ? { endDate: new Date(draft.endDate).toISOString() } : {}),
  purpose: draft.purpose,
  ...(draft.description === undefined ? {} : { description: draft.description }),
});

const createApplicationDraftService = ({ studentModel = Student, applicationModel = Application } = {}) => ({
  async create({ userId, draftData }) {
    const student = await getActiveStudent(studentModel, userId);
    const application = new applicationModel({
      ...draftData,
      applicationType: 'INDIVIDUAL',
      createdBy: student._id,
      participants: [student._id],
      status: 'DRAFT',
    });
    const saved = await application.save();
    return toDraftResponse(saved);
  },

  async get({ userId, applicationId }) {
    const student = await getActiveStudent(studentModel, userId);
    const draft = await applicationModel
      .findOne(ownedIndividualDraftFilter({ applicationId, studentId: student._id }))
      .select(DRAFT_FIELDS)
      .lean();
    if (!draft) throw httpError('Draft application not found.', 404);
    return toDraftResponse(draft);
  },

  async update({ userId, applicationId, draftData }) {
    const student = await getActiveStudent(studentModel, userId);
    const draft = await applicationModel.findOneAndUpdate(
      ownedIndividualDraftFilter({ applicationId, studentId: student._id }),
      { $set: draftData },
      { new: true, runValidators: true },
    ).select(DRAFT_FIELDS).lean();
    if (!draft) return throwDraftUnavailableOrConflict(applicationModel, applicationId, student._id);
    return toDraftResponse(draft);
  },

  async submit({ userId, applicationId }) {
    const student = await getActiveStudent(studentModel, userId);
    const filter = ownedIndividualDraftFilter({ applicationId, studentId: student._id });
    const draft = await applicationModel.findOne(filter).select(DRAFT_FIELDS).lean();
    if (!draft) return throwDraftUnavailableOrConflict(applicationModel, applicationId, student._id);

    const submissionResult = applicationSubmissionSchema.safeParse(toSubmissionInput(draft));
    if (!submissionResult.success) {
      throw httpError('Application details are invalid.', 400, validationErrors(submissionResult.error.issues));
    }

    const submitted = await applicationModel.findOneAndUpdate(
      filter,
      { $set: { status: 'PENDING_TG', participants: [student._id] } },
      { new: true, runValidators: true },
    ).select('status applicationType eventName eventType organizer eventLocation startDate endDate purpose description createdAt updatedAt');
    if (!submitted) return throwDraftUnavailableOrConflict(applicationModel, applicationId, student._id);

    return {
      applicationId: idString(submitted._id),
      status: submitted.status,
      applicationType: submitted.applicationType,
    };
  },
});

const applicationDraftService = createApplicationDraftService();

export { createApplicationDraftService };
export default applicationDraftService;

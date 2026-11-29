import Application from '../../models/application.model.js';
import AttendanceConsidered from '../../models/attendance-considered.model.js';
import ClassSection from '../../models/class-section.model.js';
import Notification from '../../models/notification.model.js';
import Student from '../../models/student.model.js';
import Subject from '../../models/subject.model.js';
import SubjectTeacherAssignment from '../../models/subject-teacher-assignment.model.js';

const httpError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  error.errors = [];
  return error;
};

const idString = (id) => id?.toString?.() ?? String(id);
const refId = (value) => value?._id ?? value;
const assignedApplicationFields = 'status applicationType eventName eventType organizer eventLocation startDate endDate purpose description createdAt createdBy participants';
const studentPopulation = {
  path: 'createdBy',
  select: 'enrollmentNumber user classSection',
  populate: [
    { path: 'user', select: 'name' },
    {
      path: 'classSection',
      select: 'year section department',
      populate: { path: 'department', select: 'name code' },
    },
  ],
};
const participantPopulation = {
  path: 'participants',
  select: 'enrollmentNumber user classSection',
  populate: [
    { path: 'user', select: 'name' },
    {
      path: 'classSection',
      select: 'year section department',
      populate: { path: 'department', select: 'name code' },
    },
  ],
};

const toStudent = (student) => {
  if (!student) return null;
  const classSection = student.classSection;
  const department = classSection?.department;
  return {
    studentId: idString(student._id),
    name: student.user?.name ?? null,
    enrollmentNumber: student.enrollmentNumber ?? null,
    academic: classSection ? {
      department: typeof department === 'object' ? department.name ?? null : null,
      academicYear: classSection.year ?? null,
      section: classSection.section ?? null,
    } : null,
  };
};

const toApplication = (application) => ({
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
  creator: toStudent(application.createdBy),
  participants: (application.participants ?? []).map(toStudent).filter(Boolean),
});

const toAttendance = (record) => ({
  subjectTeacher: record.subjectTeacher ? {
    id: idString(refId(record.subjectTeacher)),
    name: record.subjectTeacher.name ?? null,
  } : null,
  consideredAt: record.consideredAt,
});

const toNotification = (notification) => ({
  notificationId: idString(notification._id),
  type: notification.type,
  createdAt: notification.createdAt,
  subjects: (notification.subjects ?? []).map((subject) => ({ name: subject.name, code: subject.code })),
});

const createSubjectTeacherService = ({
  assignmentModel = SubjectTeacherAssignment,
  classSectionModel = ClassSection,
  subjectModel = Subject,
  studentModel = Student,
  applicationModel = Application,
  notificationModel = Notification,
  attendanceModel = AttendanceConsidered,
} = {}) => {
  const getAssignedSections = async (teacherUserId) => {
    const assignments = await assignmentModel
      .find({ teacher: teacherUserId, isActive: true })
      .select('subject classSection')
      .lean();
    if (assignments.length === 0) return [];

    const sectionIds = [...new Set(assignments.map(({ classSection }) => idString(classSection)))];
    const subjectIds = [...new Set(assignments.map(({ subject }) => idString(subject)))];
    const [sections, subjects] = await Promise.all([
      classSectionModel
        .find({ _id: { $in: sectionIds }, isActive: true })
        .select('_id department year section')
        .populate({ path: 'department', select: 'name code isActive' })
        .lean(),
      subjectModel
        .find({ _id: { $in: subjectIds }, isActive: true })
        .select('_id department name code')
        .lean(),
    ]);
    const sectionById = new Map(sections.map((section) => [idString(section._id), section]));
    const subjectById = new Map(subjects.map((subject) => [idString(subject._id), subject]));
    const validSectionIds = new Set();

    for (const assignment of assignments) {
      const section = sectionById.get(idString(assignment.classSection));
      const subject = subjectById.get(idString(assignment.subject));
      if (!section || !subject || section.department?.isActive === false) continue;
      if (idString(refId(section.department)) !== idString(refId(subject.department))) continue;
      validSectionIds.add(idString(section._id));
    }

    return sections.filter(({ _id }) => validSectionIds.has(idString(_id)));
  };

  const getRelevantApplications = async (teacherUserId) => {
    const sections = await getAssignedSections(teacherUserId);
    if (sections.length === 0) return [];
    const creatorStudents = await studentModel
      .find({ classSection: { $in: sections.map(({ _id }) => _id) }, isActive: true })
      .select('_id')
      .lean();
    if (creatorStudents.length === 0) return [];

    return applicationModel
      .find({ createdBy: { $in: creatorStudents.map(({ _id }) => _id) }, status: 'APPROVED' })
      .select(assignedApplicationFields)
      .populate(studentPopulation)
      .populate(participantPopulation)
      .sort({ createdAt: -1 })
      .lean();
  };

  const getAttendanceRecords = async (applicationIds) => {
    if (applicationIds.length === 0) return [];
    return attendanceModel
      .find({ application: { $in: applicationIds } })
      .select('application subjectTeacher consideredAt')
      .populate({ path: 'subjectTeacher', select: 'name' })
      .sort({ consideredAt: 1 })
      .lean();
  };

  const getSubjectTeacherNotifications = async (teacherUserId) => {
    const applications = await getRelevantApplications(teacherUserId);
    if (applications.length === 0) return [];
    const applicationIds = applications.map(({ _id }) => _id);
    const notifications = await notificationModel
      .find({ recipient: teacherUserId, application: { $in: applicationIds } })
      .select('type createdAt application subjects')
      .populate({ path: 'subjects', select: 'name code' })
      .sort({ createdAt: -1 })
      .lean();
    if (notifications.length === 0) return [];

    const [attendanceRecords] = await Promise.all([getAttendanceRecords(applicationIds)]);
    const applicationById = new Map(applications.map((application) => [idString(application._id), application]));
    const recordsByApplication = new Map();
    for (const record of attendanceRecords) {
      const key = idString(record.application);
      recordsByApplication.set(key, [...(recordsByApplication.get(key) ?? []), record]);
    }

    return notifications.flatMap((notification) => {
      const application = applicationById.get(idString(notification.application));
      if (!application) return [];
      const records = recordsByApplication.get(idString(application._id)) ?? [];
      return [{
        ...toNotification(notification),
        application: toApplication(application),
        attendanceConsidered: records.some((record) => idString(refId(record.subjectTeacher)) === idString(teacherUserId)),
        attendanceRecords: records.map(toAttendance),
      }];
    });
  };

  const getSubjectTeacherApplication = async (teacherUserId, applicationId) => {
    const applications = await getRelevantApplications(teacherUserId);
    const application = applications.find(({ _id }) => idString(_id) === idString(applicationId));
    if (!application) throw httpError('Application not found or not assigned to you.', 404);

    const notification = await notificationModel
      .findOne({ recipient: teacherUserId, application: application._id })
      .select('type createdAt subjects')
      .populate({ path: 'subjects', select: 'name code' })
      .lean();
    if (!notification) throw httpError('Application notification not found.', 404);

    const records = await getAttendanceRecords([application._id]);
    return {
      application: toApplication(application),
      notification: toNotification(notification),
      attendanceConsidered: records.some((record) => idString(refId(record.subjectTeacher)) === idString(teacherUserId)),
      attendanceRecords: records.map(toAttendance),
    };
  };

  const markAttendanceConsidered = async (teacherUserId, applicationId, teacherName = null, consideredAt = new Date()) => {
    const sections = await getAssignedSections(teacherUserId);
    if (sections.length === 0) throw httpError('Application not found or not assigned to you.', 404);
    const creators = await studentModel
      .find({ classSection: { $in: sections.map(({ _id }) => _id) }, isActive: true })
      .select('_id')
      .lean();
    if (creators.length === 0) throw httpError('Application not found or not assigned to you.', 404);
    const application = await applicationModel
      .findOne({ _id: applicationId, createdBy: { $in: creators.map(({ _id }) => _id) } })
      .select('status')
      .lean();
    if (!application) throw httpError('Application not found or not assigned to you.', 404);
    if (application.status !== 'APPROVED') throw httpError('Attendance can only be considered for an approved application.', 409);

    const notification = await notificationModel.findOne({ recipient: teacherUserId, application: application._id }).select('_id').lean();
    if (!notification) throw httpError('Application notification not found.', 404);

    try {
      const record = await attendanceModel.create({
        application: application._id,
        subjectTeacher: teacherUserId,
        consideredAt,
      });
      return {
        applicationId: idString(application._id),
        attendanceConsidered: toAttendance({ subjectTeacher: { _id: teacherUserId, name: teacherName }, consideredAt: record.consideredAt }),
      };
    } catch (error) {
      if (error?.code === 11000) throw httpError('Attendance has already been marked considered by you.', 409);
      throw error;
    }
  };

  return {
    getSubjectTeacherNotifications,
    getSubjectTeacherApplication,
    markAttendanceConsidered,
  };
};

const subjectTeacherService = createSubjectTeacherService();

export { createSubjectTeacherService };
export default subjectTeacherService;

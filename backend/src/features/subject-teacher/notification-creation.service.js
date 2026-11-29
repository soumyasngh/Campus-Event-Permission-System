import ClassSection from '../../models/class-section.model.js';
import Notification from '../../models/notification.model.js';
import Student from '../../models/student.model.js';
import Subject from '../../models/subject.model.js';
import SubjectTeacherAssignment from '../../models/subject-teacher-assignment.model.js';
import User from '../../models/user.model.js';

const idString = (id) => id?.toString?.() ?? String(id);

const createSubjectTeacherNotificationService = ({
  studentModel = Student,
  classSectionModel = ClassSection,
  assignmentModel = SubjectTeacherAssignment,
  subjectModel = Subject,
  userModel = User,
  notificationModel = Notification,
} = {}) => async ({ applicationId, creatorStudentId, departmentId, session }) => {
  let creatorQuery = studentModel.findOne({ _id: creatorStudentId, isActive: true });
  if (session) creatorQuery = creatorQuery.session(session);
  const creator = await creatorQuery
    .select('classSection')
    .lean();
  if (!creator) return 0;

  let classSectionQuery = classSectionModel.findOne({ _id: creator.classSection, department: departmentId, isActive: true });
  if (session) classSectionQuery = classSectionQuery.session(session);
  const classSection = await classSectionQuery
    .select('_id department')
    .lean();
  if (!classSection) return 0;

  let assignmentQuery = assignmentModel.find({ classSection: classSection._id, isActive: true });
  if (session) assignmentQuery = assignmentQuery.session(session);
  const assignments = await assignmentQuery
    .select('subject teacher')
    .lean();
  if (assignments.length === 0) return 0;

  const subjectIds = [...new Set(assignments.map(({ subject }) => idString(subject)))];
  let subjectQuery = subjectModel.find({ _id: { $in: subjectIds }, department: departmentId, isActive: true });
  if (session) subjectQuery = subjectQuery.session(session);
  const subjects = await subjectQuery
    .select('_id department')
    .lean();
  const activeSubjectIds = new Set(subjects
    .filter((subject) => idString(subject.department) === idString(departmentId))
    .map(({ _id }) => idString(_id)));
  const subjectsByTeacher = new Map();
  for (const assignment of assignments) {
    const teacherId = idString(assignment.teacher);
    const subjectId = idString(assignment.subject);
    if (!activeSubjectIds.has(subjectId)) continue;
    const teacherSubjects = subjectsByTeacher.get(teacherId) ?? new Map();
    teacherSubjects.set(subjectId, assignment.subject);
    subjectsByTeacher.set(teacherId, teacherSubjects);
  }
  if (subjectsByTeacher.size === 0) return 0;

  let userQuery = userModel.find({ _id: { $in: [...subjectsByTeacher.keys()] }, role: 'SUBJECT_TEACHER', status: 'ACTIVE' });
  if (session) userQuery = userQuery.session(session);
  const users = await userQuery
    .select('_id')
    .lean();
  const activeTeacherIds = new Set(users.map(({ _id }) => idString(_id)));

  const notifications = [...subjectsByTeacher.entries()]
    .filter(([teacherId]) => activeTeacherIds.has(teacherId))
    .map(([teacherId, assignedSubjects]) => notificationModel.updateOne(
      { recipient: teacherId, application: applicationId },
      {
        $setOnInsert: {
          recipient: teacherId,
          application: applicationId,
          type: 'APPLICATION_APPROVED',
        },
        $addToSet: { subjects: { $each: [...assignedSubjects.values()] } },
      },
      { upsert: true, runValidators: true, ...(session ? { session } : {}) },
    ));

  await Promise.all(notifications);
  return notifications.length;
};

const createSubjectTeacherNotifications = createSubjectTeacherNotificationService();

export { createSubjectTeacherNotificationService };
export default createSubjectTeacherNotifications;

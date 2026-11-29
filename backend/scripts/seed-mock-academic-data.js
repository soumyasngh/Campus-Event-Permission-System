// Development/testing data only. Never run this script against production data.
import 'dotenv/config';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import app from '../src/app.js';
import connectToDatabase from '../src/config/database.js';
import ClassSection from '../src/models/class-section.model.js';
import Department from '../src/models/department.model.js';
import Faculty from '../src/models/faculty.model.js';
import Student from '../src/models/student.model.js';
import Subject from '../src/models/subject.model.js';
import SubjectTeacherAssignment from '../src/models/subject-teacher-assignment.model.js';
import User from '../src/models/user.model.js';
import comparePassword from '../src/utils/password.util.js';
import searchStudents from '../src/features/students/student-search.service.js';

const EXPECTED_DATABASE_NAME = 'present-pass-new';
const DEVELOPMENT_PASSWORD = 'CampusMock-Dev-2026!';
const DEPARTMENT = { name: 'Mock End-to-End Test Department', code: 'MOCKE2E' };
const CLASS_SECTION = { year: 3, section: 'A' };

const STAFF_ACCOUNTS = {
  hod: { name: 'Hayden Reed', email: 'mock.hod@campus.test', role: 'HOD' },
  teacherGuardian: { name: 'Taylor Quinn', email: 'mock.tg@campus.test', role: 'TEACHER_GUARDIAN' },
  subjectTeachers: [
    { name: 'Riley Chen', email: 'mock.teacher1@campus.test', role: 'SUBJECT_TEACHER' },
    { name: 'Jordan Blake', email: 'mock.teacher2@campus.test', role: 'SUBJECT_TEACHER' },
  ],
};

const MOCK_STUDENTS = [
  { name: 'Avery MockE2E', email: 'mock.student01@campus.test', enrollmentNumber: 'MOCK-2026-001' },
  { name: 'Bailey MockE2E', email: 'mock.student02@campus.test', enrollmentNumber: 'MOCK-2026-002' },
  { name: 'Casey MockE2E', email: 'mock.student03@campus.test', enrollmentNumber: 'MOCK-2026-003' },
  { name: 'Devon MockE2E', email: 'mock.student04@campus.test', enrollmentNumber: 'MOCK-2026-004' },
  { name: 'Emery MockE2E', email: 'mock.student05@campus.test', enrollmentNumber: 'MOCK-2026-005' },
];

const MOCK_SUBJECTS = [
  { name: 'MockE2E Software Engineering', code: 'MOCKE2E-SE' },
  { name: 'MockE2E Database Systems', code: 'MOCKE2E-DB' },
];

const sameId = (left, right) => left?.toString() === right?.toString();
const isDuplicateKey = (error) => error?.code === 11000;

const conflict = (message) => {
  const error = new Error(message);
  error.name = 'SeedConflictError';
  throw error;
};

const requireExistingMatches = (document, matches, label) => {
  if (!matches(document)) {
    conflict(`Existing ${label} conflicts with the MOCKE2E setup; it was not changed.`);
  }
  return document;
};

const findOrCreate = async ({ Model, filter, values, select, label, matches }) => {
  let document = await Model.findOne(filter).select(select);
  if (document) {
    return { document: requireExistingMatches(document, matches, label), created: false };
  }

  try {
    document = new Model(values);
    await document.save();
    return { document, created: true };
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;

    document = await Model.findOne(filter).select(select);
    if (!document) throw error;
    return { document: requireExistingMatches(document, matches, label), created: false };
  }
};

const USER_SELECT = '+password name email role status student faculty';

const ensureUser = async ({ name, email, role }) => {
  const result = await findOrCreate({
    Model: User,
    filter: { email },
    values: { name, email, password: DEVELOPMENT_PASSWORD, role, status: 'ACTIVE' },
    select: USER_SELECT,
    label: `User (${email})`,
    matches: (user) => user.name === name
      && user.email === email
      && user.role === role
      && user.status === 'ACTIVE',
  });

  if (!await comparePassword(DEVELOPMENT_PASSWORD, result.document.password)) {
    conflict(`Existing User (${email}) has a different password; it was not changed.`);
  }
  return result;
};

const ensureDepartment = (hodId) => findOrCreate({
  Model: Department,
  filter: { code: DEPARTMENT.code },
  values: { ...DEPARTMENT, hod: hodId, isActive: true },
  select: 'name code hod isActive',
  label: `Department (${DEPARTMENT.code})`,
  matches: (department) => department.name === DEPARTMENT.name
    && department.code === DEPARTMENT.code
    && sameId(department.hod, hodId)
    && department.isActive === true,
});

const ensureClassSection = (departmentId, teacherGuardianId) => findOrCreate({
  Model: ClassSection,
  filter: {
    department: departmentId,
    year: CLASS_SECTION.year,
    section: CLASS_SECTION.section,
  },
  values: {
    department: departmentId,
    ...CLASS_SECTION,
    teacherGuardian: teacherGuardianId,
    isActive: true,
  },
  select: 'department year section teacherGuardian isActive',
  label: `ClassSection (${DEPARTMENT.code}/${CLASS_SECTION.year}${CLASS_SECTION.section})`,
  matches: (classSection) => sameId(classSection.department, departmentId)
    && classSection.year === CLASS_SECTION.year
    && classSection.section === CLASS_SECTION.section
    && sameId(classSection.teacherGuardian, teacherGuardianId)
    && classSection.isActive === true,
});

const ensureFaculty = async (user, departmentId) => {
  if (user.faculty) {
    const faculty = await Faculty.findById(user.faculty).select('user department isActive');
    if (!faculty
      || !sameId(faculty.user, user._id)
      || !sameId(faculty.department, departmentId)
      || faculty.isActive !== true) {
      conflict(`Subject Teacher User (${user.email}) has a conflicting Faculty link; no link was changed.`);
    }
    return { document: faculty, created: false, userLinked: false };
  }

  const facultyResult = await findOrCreate({
    Model: Faculty,
    filter: { user: user._id },
    values: { user: user._id, department: departmentId, isActive: true },
    select: 'user department isActive',
    label: `Faculty (${user.email})`,
    matches: (faculty) => sameId(faculty.user, user._id)
      && sameId(faculty.department, departmentId)
      && faculty.isActive === true,
  });

  user.faculty = facultyResult.document._id;
  await user.save();
  return { ...facultyResult, userLinked: true };
};

const ensureSubject = (departmentId, subjectData) => findOrCreate({
  Model: Subject,
  filter: { department: departmentId, code: subjectData.code },
  values: { department: departmentId, ...subjectData, isActive: true },
  select: 'department name code isActive',
  label: `Subject (${subjectData.code})`,
  matches: (subject) => sameId(subject.department, departmentId)
    && subject.name === subjectData.name
    && subject.code === subjectData.code
    && subject.isActive === true,
});

const ensureAssignment = (subjectId, classSectionId, teacherId) => findOrCreate({
  Model: SubjectTeacherAssignment,
  filter: { subject: subjectId, classSection: classSectionId },
  values: { subject: subjectId, classSection: classSectionId, teacher: teacherId, isActive: true },
  select: 'subject classSection teacher isActive',
  label: `SubjectTeacherAssignment (${subjectId}/${classSectionId})`,
  matches: (assignment) => sameId(assignment.subject, subjectId)
    && sameId(assignment.classSection, classSectionId)
    && sameId(assignment.teacher, teacherId)
    && assignment.isActive === true,
});

const ensureStudent = async (user, classSectionId, studentData) => {
  const matches = (student) => sameId(student.user, user._id)
    && student.enrollmentNumber === studentData.enrollmentNumber
    && sameId(student.classSection, classSectionId)
    && student.isActive === true;
  let student;
  let created = false;

  if (user.student) {
    student = await Student.findById(user.student).select('user enrollmentNumber classSection isActive');
    if (!student) conflict(`Student User (${user.email}) points to a missing Student record; no link was changed.`);
    requireExistingMatches(student, matches, `Student (${studentData.enrollmentNumber})`);
  }

  const byUser = await Student.findOne({ user: user._id }).select('user enrollmentNumber classSection isActive');
  const byEnrollment = await Student.findOne({ enrollmentNumber: studentData.enrollmentNumber })
    .select('user enrollmentNumber classSection isActive');

  if (byUser && byEnrollment && !sameId(byUser._id, byEnrollment._id)) {
    conflict(`Student User (${user.email}) and enrollment (${studentData.enrollmentNumber}) resolve to different records.`);
  }
  const existing = student || byUser || byEnrollment;
  if (existing) {
    student = requireExistingMatches(existing, matches, `Student (${studentData.enrollmentNumber})`);
  } else {
    student = new Student({
      user: user._id,
      enrollmentNumber: studentData.enrollmentNumber,
      classSection: classSectionId,
      isActive: true,
    });
    try {
      await student.save();
      created = true;
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      student = await Student.findOne({ user: user._id }).select('user enrollmentNumber classSection isActive');
      if (!student) throw error;
      requireExistingMatches(student, matches, `Student (${studentData.enrollmentNumber})`);
    }
  }

  let userLinked = false;
  if (!user.student) {
    user.student = student._id;
    await user.save();
    userLinked = true;
  } else if (!sameId(user.student, student._id)) {
    conflict(`Student User (${user.email}) is linked to a different Student record; no link was changed.`);
  }

  return { document: student, created, userLinked };
};

const verifyRelationships = async ({ hod, teacherGuardian, department, classSection, teachers, faculties, subjects, assignments, students }) => {
  const [storedHod, storedTg, storedDepartment, storedSection, storedTeachers, storedFaculties, storedSubjects, storedAssignments, storedStudents, storedStudentUsers] = await Promise.all([
    User.findById(hod._id).select('_id email role status'),
    User.findById(teacherGuardian._id).select('_id email role status'),
    Department.findById(department._id).select('_id name code hod isActive'),
    ClassSection.findById(classSection._id).select('_id department year section teacherGuardian isActive'),
    User.find({ _id: { $in: teachers.map(({ document }) => document._id) } }).select('_id email role status faculty'),
    Faculty.find({ _id: { $in: faculties.map(({ document }) => document._id) } }).select('_id user department isActive'),
    Subject.find({ _id: { $in: subjects.map(({ document }) => document._id) } }).select('_id department name code isActive'),
    SubjectTeacherAssignment.find({ _id: { $in: assignments.map(({ document }) => document._id) } })
      .select('_id subject classSection teacher isActive'),
    Student.find({ _id: { $in: students.map(({ document }) => document._id) } })
      .select('_id user enrollmentNumber classSection isActive'),
    User.find({ _id: { $in: students.map(({ user }) => user._id) } })
      .select('_id email role status student'),
  ]);

  const hasAllTeachers = storedTeachers.length === 2 && teachers.every(({ document: teacher }) => (
    storedTeachers.some((stored) => stored.email === teacher.email
      && stored.role === 'SUBJECT_TEACHER'
      && stored.status === 'ACTIVE'
      && faculties.some((faculty) => sameId(stored.faculty, faculty.document._id)))
  ));
  const hasAllFaculties = storedFaculties.length === 2 && faculties.every(({ document: faculty }) => (
    storedFaculties.some((stored) => sameId(stored._id, faculty._id)
      && sameId(stored.user, faculty.user)
      && sameId(stored.department, department._id)
      && stored.isActive === true)
  ));
  const hasAllSubjects = storedSubjects.length === 2 && subjects.every(({ document: subject }) => (
    storedSubjects.some((stored) => sameId(stored._id, subject._id)
      && sameId(stored.department, department._id)
      && stored.name === subject.name
      && stored.code === subject.code
      && stored.isActive === true)
  ));
  const hasAllAssignments = storedAssignments.length === 2 && assignments.every(({ document: assignment }) => (
    storedAssignments.some((stored) => sameId(stored._id, assignment._id)
      && sameId(stored.subject, assignment.subject)
      && sameId(stored.classSection, classSection._id)
      && sameId(stored.teacher, assignment.teacher)
      && stored.isActive === true)
  ));
  const hasAllStudents = storedStudents.length === 5 && students.every(({ document: student, user }) => (
    storedStudents.some((stored) => sameId(stored._id, student._id)
      && sameId(stored.user, user._id)
      && stored.enrollmentNumber === student.enrollmentNumber
      && sameId(stored.classSection, classSection._id)
      && stored.isActive === true)
  ));
  const hasAllStudentUsers = storedStudentUsers.length === 5 && students.every(({ document: student, user }) => (
    storedStudentUsers.some((stored) => sameId(stored._id, user._id)
      && stored.email === user.email
      && stored.role === 'STUDENT'
      && stored.status === 'ACTIVE'
      && sameId(stored.student, student._id))
  ));
  const valid = storedHod?.role === 'HOD'
    && storedHod.status === 'ACTIVE'
    && storedTg?.role === 'TEACHER_GUARDIAN'
    && storedTg.status === 'ACTIVE'
    && storedDepartment?.name === DEPARTMENT.name
    && storedDepartment.code === DEPARTMENT.code
    && sameId(storedDepartment.hod, hod._id)
    && storedDepartment.isActive === true
    && sameId(storedSection?.department, department._id)
    && storedSection.year === CLASS_SECTION.year
    && storedSection.section === CLASS_SECTION.section
    && sameId(storedSection.teacherGuardian, teacherGuardian._id)
    && storedSection.isActive === true
    && hasAllTeachers
    && hasAllFaculties
    && hasAllSubjects
    && hasAllAssignments
    && hasAllStudents
    && hasAllStudentUsers;

  if (!valid) conflict('Mock academic relationship verification failed. No existing records were overwritten.');
};

const verifySearch = async (students) => {
  const results = await searchStudents({ userId: students[0].user._id.toString(), query: 'MockE2E' });
  const expectedIds = new Set(students.map(({ document }) => document._id.toString()));
  if (results.length !== 5 || results.some(({ studentId }) => !expectedIds.has(studentId))) {
    conflict('Student Search API did not return exactly the five MOCKE2E students.');
  }
  if (results.some((result) => result.departmentName !== DEPARTMENT.name
    || result.academicYear !== CLASS_SECTION.year
    || result.section !== CLASS_SECTION.section)) {
    conflict('Student Search API returned incorrect mock academic relationships.');
  }
  return results;
};

const verifyLoginApi = async (accounts) => {
  if (!process.env.JWT_SECRET) {
    console.log('- Login API check skipped: JWT_SECRET is not configured; password hashes were still verified.');
    return false;
  }

  const server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth/login`;
    for (const account of accounts) {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: account.email, password: DEVELOPMENT_PASSWORD }),
      });
      const body = await response.json();
      if (response.status !== 200
        || body.success !== true
        || body.data?.user?.role !== account.role
        || body.data?.user?.email !== account.email
        || typeof body.data?.token !== 'string') {
        conflict(`Login API verification failed for ${account.email}.`);
      }
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  return true;
};

const seedMockAcademicData = async () => {
  if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error('This development-only seed script refuses to run in production.');
  }

  await connectToDatabase();
  const databaseName = mongoose.connection.db?.databaseName;
  if (databaseName !== EXPECTED_DATABASE_NAME) {
    throw new Error(`Refusing database '${databaseName ?? '(unknown)'}'; expected '${EXPECTED_DATABASE_NAME}'.`);
  }

  const accountSpecs = [
    STAFF_ACCOUNTS.hod,
    STAFF_ACCOUNTS.teacherGuardian,
    ...STAFF_ACCOUNTS.subjectTeachers,
    ...MOCK_STUDENTS.map(({ name, email }) => ({ name, email, role: 'STUDENT' })),
  ];
  const users = [];
  for (const account of accountSpecs) users.push(await ensureUser(account));

  const byEmail = new Map(users.map(({ document }) => [document.email, document]));
  const hod = byEmail.get(STAFF_ACCOUNTS.hod.email);
  const teacherGuardian = byEmail.get(STAFF_ACCOUNTS.teacherGuardian.email);
  const teachers = STAFF_ACCOUNTS.subjectTeachers.map(({ email }) => byEmail.get(email));
  const studentUsers = MOCK_STUDENTS.map(({ email }) => byEmail.get(email));

  const department = await ensureDepartment(hod._id);
  const classSection = await ensureClassSection(department.document._id, teacherGuardian._id);

  const faculties = [];
  for (const teacher of teachers) faculties.push(await ensureFaculty(teacher, department.document._id));

  const subjects = [];
  for (const subjectData of MOCK_SUBJECTS) {
    subjects.push(await ensureSubject(department.document._id, subjectData));
  }

  const assignments = [];
  for (let index = 0; index < subjects.length; index += 1) {
    assignments.push(await ensureAssignment(
      subjects[index].document._id,
      classSection.document._id,
      teachers[index]._id,
    ));
  }

  const students = [];
  for (let index = 0; index < MOCK_STUDENTS.length; index += 1) {
    students.push(await ensureStudent(studentUsers[index], classSection.document._id, MOCK_STUDENTS[index]));
  }

  await verifyRelationships({
    hod,
    teacherGuardian,
    department: department.document,
    classSection: classSection.document,
    teachers: teachers.map((document) => ({ document })),
    faculties: faculties.map(({ document }) => ({ document })),
    subjects: subjects.map(({ document }) => ({ document })),
    assignments: assignments.map(({ document }) => ({ document })),
    students: students.map((student, index) => ({ ...student, user: studentUsers[index] })),
  });

  const studentSearchResults = await verifySearch(students.map((student, index) => ({
    ...student,
    user: studentUsers[index],
  })));
  const loginVerified = await verifyLoginApi(accountSpecs);
  const state = (created) => created ? 'created' : 'already existed and verified';

  console.log(`Verified development mock academic setup in '${EXPECTED_DATABASE_NAME}':`);
  console.log(`- Mock User accounts: ${users.filter(({ created }) => created).length} created; ${users.filter(({ created }) => !created).length} already existed and verified`);
  console.log(`- Department ${DEPARTMENT.code}: ${state(department.created)}`);
  console.log(`- HOD ${hod.email}: active HOD account verified`);
  console.log(`- TG ${teacherGuardian.email}: active TG and ClassSection assignment verified`);
  console.log(`- ClassSection ${DEPARTMENT.code}/${CLASS_SECTION.year}${CLASS_SECTION.section}: ${state(classSection.created)}`);
  console.log(`- Subject teachers: ${teachers.map(({ email }) => email).join(', ')}`);
  console.log(`- Faculties: ${faculties.map(({ created }) => state(created)).join('; ')}`);
  console.log(`- Subjects: ${subjects.map(({ document, created }) => `${document.code} (${state(created)})`).join(', ')}`);
  console.log(`- Subject Teacher Assignments: ${assignments.length} relationships verified`);
  console.log(`- Students: ${students.length} active mock students verified`);
  console.log(`- Student Search API: returned ${studentSearchResults.length} MOCKE2E students with matching department/year/section`);
  console.log(`- Login API: ${loginVerified ? `verified all ${accountSpecs.length} accounts` : 'not verified'}`);
  console.log('- Passwords were stored through the User model hash hook; no plain-text password was printed.');
};

try {
  await seedMockAcademicData();
} catch (error) {
  if (error.name === 'SeedConflictError'
    || error.message.startsWith('Refusing')
    || error.message.includes('refuses to run in production')) {
    console.error(`Mock academic seed stopped safely: ${error.message}`);
  } else {
    console.error('Mock academic seed failed. Check the development database connection and configuration.');
  }
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
}

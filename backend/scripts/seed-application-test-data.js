// Development/testing data only. Do not run this script in production.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectToDatabase from '../src/config/database.js';
import User from '../src/models/user.model.js';
import Department from '../src/models/department.model.js';
import ClassSection from '../src/models/class-section.model.js';
import Student from '../src/models/student.model.js';
import comparePassword from '../src/utils/password.util.js';

const EXPECTED_DATABASE_NAME = 'present-pass-new';
const EXISTING_STUDENT_EMAIL = 'test.student@example.com';
const EXISTING_STUDENT_ID = '6b0ae785602f3765182abe54';

const TEST_ACCOUNTS = {
  hod: {
    name: 'Test HOD',
    email: 'test.hod@example.test',
    role: 'HOD',
    password: 'DevOnly-TestAccount-2026!',
  },
  teacherGuardian: {
    name: 'Test Teacher Guardian',
    email: 'test.tg@example.test',
    role: 'TEACHER_GUARDIAN',
    password: 'DevOnly-TestAccount-2026!',
  },
};

const DEPARTMENT = {
  name: 'Application API Test Department',
  code: 'APPTEST',
};
const CLASS_SECTION = { year: 3, section: 'Z' };
const ENROLLMENT_NUMBER = 'DEV-APPLICATION-TEST-0001';

const sameId = (left, right) => left?.toString() === right?.toString();

const duplicateKey = (error) => error?.code === 11000;

const requireExistingMatches = (document, matches, label) => {
  if (!matches) {
    throw new Error(`An existing ${label} conflicts with the expected development seed data; no existing record was changed.`);
  }
  return document;
};

const findOrCreate = async ({ Model, filter, values, select, label, matches }) => {
  let document = await Model.findOne(filter).select(select);
  if (document) {
    return { document: requireExistingMatches(document, matches(document), label), created: false };
  }

  try {
    document = new Model(values);
    await document.save();
    return { document, created: true };
  } catch (error) {
    if (!duplicateKey(error)) throw error;

    document = await Model.findOne(filter).select(select);
    if (!document) throw error;
    return { document: requireExistingMatches(document, matches(document), label), created: false };
  }
};

const ensureTestUser = async ({ name, email, role, password }) => findOrCreate({
  Model: User,
  filter: { email },
  values: { name, email, password, role, status: 'ACTIVE' },
  select: '+password name email role status',
  label: `test ${role} User (${email})`,
  matches: (user) => user.name === name
    && user.email === email
    && user.role === role
    && user.status === 'ACTIVE',
}).then(async ({ document, created }) => {
  const passwordMatches = await comparePassword(password, document.password);
  if (!passwordMatches) {
    throw new Error(`The existing test User ${email} has different credentials; it was not changed.`);
  }
  return { document, created };
});

const ensureDepartment = async (hodId) => findOrCreate({
  Model: Department,
  filter: { code: DEPARTMENT.code },
  values: { ...DEPARTMENT, hod: hodId },
  select: 'name code hod isActive',
  label: `Department (${DEPARTMENT.code})`,
  matches: (department) => department.name === DEPARTMENT.name
    && sameId(department.hod, hodId)
    && department.isActive === true,
});

const ensureClassSection = async (departmentId, teacherGuardianId) => findOrCreate({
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
  },
  select: 'department year section teacherGuardian isActive',
  label: `ClassSection (${DEPARTMENT.code}/${CLASS_SECTION.year}${CLASS_SECTION.section})`,
  matches: (classSection) => sameId(classSection.department, departmentId)
    && classSection.year === CLASS_SECTION.year
    && classSection.section === CLASS_SECTION.section
    && sameId(classSection.teacherGuardian, teacherGuardianId)
    && classSection.isActive === true,
});

const findTestStudentUser = async () => {
  const user = await User.findOne({ email: EXISTING_STUDENT_EMAIL }).select('_id email role status student');
  if (!user
    || !sameId(user._id, EXISTING_STUDENT_ID)
    || user.role !== 'STUDENT'
    || user.status !== 'ACTIVE') {
    throw new Error('The expected active Test Student User was not found; no student User will be created.');
  }
  return user;
};

const ensureStudent = async (userId, classSectionId) => {
  let byUser = await Student.findOne({ user: userId }).select('user enrollmentNumber classSection isActive');
  const byEnrollment = await Student.findOne({ enrollmentNumber: ENROLLMENT_NUMBER })
    .select('user enrollmentNumber classSection isActive');

  if (byUser && byEnrollment && !sameId(byUser._id, byEnrollment._id)) {
    throw new Error('Existing Student records conflict with the seed enrollment number; no record was changed.');
  }

  const existing = byUser || byEnrollment;
  if (existing) {
    const matches = sameId(existing.user, userId)
      && existing.enrollmentNumber === ENROLLMENT_NUMBER
      && sameId(existing.classSection, classSectionId)
      && existing.isActive === true;
    return {
      document: requireExistingMatches(existing, matches, `Student (${ENROLLMENT_NUMBER})`),
      created: false,
    };
  }

  const student = new Student({
    user: userId,
    enrollmentNumber: ENROLLMENT_NUMBER,
    classSection: classSectionId,
  });

  try {
    await student.save();
    return { document: student, created: true };
  } catch (error) {
    if (!duplicateKey(error)) throw error;
    byUser = await Student.findOne({ user: userId }).select('user enrollmentNumber classSection isActive');
    if (!byUser) throw error;
    const matches = sameId(byUser.user, userId)
      && byUser.enrollmentNumber === ENROLLMENT_NUMBER
      && sameId(byUser.classSection, classSectionId)
      && byUser.isActive === true;
    return {
      document: requireExistingMatches(byUser, matches, `Student (${ENROLLMENT_NUMBER})`),
      created: false,
    };
  }
};

const linkStudentUser = async (user, studentId) => {
  if (user.student && !sameId(user.student, studentId)) {
    throw new Error('The existing Test Student User is linked to a different Student record; no link was changed.');
  }

  if (!user.student) {
    user.student = studentId;
    await user.save();
    return true;
  }
  return false;
};

const verifyRelationships = async ({ hodId, teacherGuardianId, departmentId, classSectionId, studentId }) => {
  const [hod, teacherGuardian, studentUser, department, classSection, student] = await Promise.all([
    User.findById(hodId).select('_id role status'),
    User.findById(teacherGuardianId).select('_id role status'),
    User.findById(EXISTING_STUDENT_ID).select('_id role status student'),
    Department.findById(departmentId).select('_id hod'),
    ClassSection.findById(classSectionId).select('_id department teacherGuardian'),
    Student.findById(studentId).select('_id user classSection isActive'),
  ]);

  const valid = hod?.role === 'HOD'
    && hod.status === 'ACTIVE'
    && teacherGuardian?.role === 'TEACHER_GUARDIAN'
    && teacherGuardian.status === 'ACTIVE'
    && studentUser?.role === 'STUDENT'
    && studentUser.status === 'ACTIVE'
    && sameId(studentUser.student, studentId)
    && sameId(department?.hod, hodId)
    && sameId(classSection?.department, departmentId)
    && sameId(classSection?.teacherGuardian, teacherGuardianId)
    && sameId(student?.user, EXISTING_STUDENT_ID)
    && sameId(student?.classSection, classSectionId)
    && student.isActive === true;

  if (!valid) {
    throw new Error('Seed relationship verification failed. Existing records were not overwritten.');
  }
};

const seedApplicationTestData = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('This development-only seed script cannot run in production.');
  }

  await connectToDatabase();

  if (mongoose.connection.db.databaseName !== EXPECTED_DATABASE_NAME) {
    throw new Error(`Refusing to seed database '${mongoose.connection.db.databaseName}'; expected '${EXPECTED_DATABASE_NAME}'.`);
  }

  const studentUser = await findTestStudentUser();

  const hod = await ensureTestUser(TEST_ACCOUNTS.hod);
  const teacherGuardian = await ensureTestUser(TEST_ACCOUNTS.teacherGuardian);
  const department = await ensureDepartment(hod.document._id);
  const classSection = await ensureClassSection(department.document._id, teacherGuardian.document._id);
  const student = await ensureStudent(studentUser._id, classSection.document._id);
  const studentUserLinked = await linkStudentUser(studentUser, student.document._id);

  await verifyRelationships({
    hodId: hod.document._id,
    teacherGuardianId: teacherGuardian.document._id,
    departmentId: department.document._id,
    classSectionId: classSection.document._id,
    studentId: student.document._id,
  });

  const recordState = (created) => (created ? 'created' : 'already existed and verified');
  console.log(`Verified development/test data in MongoDB database '${EXPECTED_DATABASE_NAME}':`);
  console.log(`- HOD User ${hod.document.email}: ${recordState(hod.created)} (${hod.document._id})`);
  console.log(`- Teacher Guardian User ${teacherGuardian.document.email}: ${recordState(teacherGuardian.created)} (${teacherGuardian.document._id})`);
  console.log(`- Department ${DEPARTMENT.code}: ${recordState(department.created)} (${department.document._id})`);
  console.log(`- ClassSection ${DEPARTMENT.code}/${CLASS_SECTION.year}${CLASS_SECTION.section}: ${recordState(classSection.created)} (${classSection.document._id})`);
  console.log(`- Student ${ENROLLMENT_NUMBER}: ${recordState(student.created)} (${student.document._id})`);
  console.log(`- Existing Test Student User reference: ${studentUserLinked ? 'linked' : 'already linked and verified'}`);
};

try {
  await seedApplicationTestData();
} catch {
  console.error('Could not seed application test data. Check the configured database, expected account, and seed-data conflicts.');
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
}

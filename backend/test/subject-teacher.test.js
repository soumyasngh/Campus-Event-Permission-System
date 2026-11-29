import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createSubjectTeacherRouter } from '../src/features/subject-teacher/subject-teacher.routes.js';
import { createSubjectTeacherService } from '../src/features/subject-teacher/subject-teacher.service.js';

const teacherId = '100000000000000000000001';
const studentUserId = '100000000000000000000002';
const otherTeacherId = '100000000000000000000003';
const departmentId = '200000000000000000000001';
const sectionId = '300000000000000000000001';
const creatorId = '400000000000000000000001';
const participantId = '400000000000000000000002';
const subjectId = '500000000000000000000001';
const applicationId = '600000000000000000000001';
const notificationId = '700000000000000000000001';

const query = (resolveValue) => ({
  select() { return this; },
  populate() { return this; },
  sort() { return this; },
  lean() { return Promise.resolve(typeof resolveValue === 'function' ? resolveValue() : resolveValue); },
});

const section = {
  _id: sectionId,
  department: { _id: departmentId, name: 'Mock Department', code: 'MOCK', isActive: true },
  year: 3,
  section: 'A',
};
const assignedSubject = { _id: subjectId, department: departmentId, name: 'Mock Computing', code: 'MC' };
const creator = {
  _id: creatorId,
  enrollmentNumber: 'MOCK-001',
  user: { _id: studentUserId, name: 'Avery Mock' },
  classSection: section,
};
const participant = {
  _id: participantId,
  enrollmentNumber: 'MOCK-002',
  user: { _id: '100000000000000000000004', name: 'Bailey Mock', email: 'private@example.test', password: 'must-not-leak' },
  classSection: section,
};
const approvedApplication = {
  _id: applicationId,
  createdBy: creator,
  participants: [creator, participant],
  status: 'APPROVED',
  applicationType: 'TEAM',
  eventName: 'Research Symposium',
  eventType: 'Conference',
  organizer: 'Research Council',
  eventLocation: 'Science Hall',
  startDate: new Date('2027-05-16T09:00:00.000Z'),
  endDate: new Date('2027-05-16T17:00:00.000Z'),
  purpose: 'Present a project',
  description: 'Team summary',
  createdAt: new Date('2027-04-01T10:00:00.000Z'),
};
const notification = {
  _id: notificationId,
  recipient: teacherId,
  application: applicationId,
  subjects: [assignedSubject],
  type: 'APPLICATION_APPROVED',
  createdAt: new Date('2027-04-01T10:01:00.000Z'),
};

const fixture = ({ applications = [approvedApplication], notifications = [notification], attendance = [], failDuplicate = false } = {}) => {
  const captured = {};
  let marked = false;
  const service = createSubjectTeacherService({
    assignmentModel: {
      find(filter) {
        captured.assignmentFilter = filter;
        if (filter.teacher) return query(filter.teacher === teacherId ? [{ subject: subjectId, classSection: sectionId }] : []);
        return query([{ subject: subjectId, classSection: sectionId, teacher: teacherId }]);
      },
    },
    classSectionModel: {
      find(filter) {
        captured.sectionFilter = filter;
        return query([section]);
      },
    },
    subjectModel: {
      find(filter) {
        captured.subjectFilter = filter;
        return query([assignedSubject]);
      },
    },
    studentModel: {
      find(filter) {
        captured.studentFilter = filter;
        return query([creator]);
      },
    },
    applicationModel: {
      find(filter) {
        captured.applicationFilter = filter;
        return query(applications.filter((item) => item.status === filter.status
          && filter.createdBy.$in.includes(item.createdBy?._id ?? item.createdBy)));
      },
      findOne(filter) {
        captured.applicationOneFilter = filter;
        return query(applications.find((item) => item._id === filter._id
          && filter.createdBy.$in.includes(item.createdBy?._id ?? item.createdBy)) ?? null);
      },
    },
    notificationModel: {
      find(filter) {
        captured.notificationFilter = filter;
        return query(notifications);
      },
      findOne(filter) {
        captured.notificationOneFilter = filter;
        return query(notifications.find((item) => item.application === filter.application && item.recipient === filter.recipient) ?? null);
      },
    },
    attendanceModel: {
      find(filter) {
        captured.attendanceFilter = filter;
        return query(attendance);
      },
      async create(record) {
        captured.createdAttendance = record;
        if (failDuplicate && marked) throw Object.assign(new Error('duplicate key'), { code: 11000 });
        if (marked) throw Object.assign(new Error('duplicate key'), { code: 11000 });
        marked = true;
        return { ...record, consideredAt: record.consideredAt };
      },
    },
  });
  return { captured, service };
};

describe('Subject Teacher notification and application access', () => {
  it('returns only approved applications with notifications for the assigned teacher and includes safe details', async () => {
    const { captured, service } = fixture();
    const result = await service.getSubjectTeacherNotifications(teacherId);
    assert.equal(result.length, 1);
    assert.equal(result[0].type, 'APPLICATION_APPROVED');
    assert.equal(result[0].application.status, 'APPROVED');
    assert.equal(result[0].application.applicationType, 'TEAM');
    assert.equal(result[0].application.creator.academic.department, 'Mock Department');
    assert.equal(result[0].application.creator.academic.academicYear, 3);
    assert.equal(result[0].application.participants[1].enrollmentNumber, 'MOCK-002');
    assert.equal(result[0].attendanceConsidered, false);
    assert.equal(JSON.stringify(result).includes('private@example.test'), false);
    assert.equal(JSON.stringify(result).includes('must-not-leak'), false);
    assert.equal(captured.applicationFilter.status, 'APPROVED');
    assert.deepEqual(captured.notificationFilter, { recipient: teacherId, application: { $in: [applicationId] } });
  });

  it('returns an empty notification list when the teacher has no active assignments', async () => {
    const service = createSubjectTeacherService({ assignmentModel: { find: () => query([]) } });
    assert.deepEqual(await service.getSubjectTeacherNotifications(teacherId), []);
  });

  it('returns application details only when the teacher has an assignment and a notification', async () => {
    const { captured, service } = fixture({ attendance: [{
      application: applicationId,
      subjectTeacher: { _id: teacherId, name: 'Riley Chen' },
      consideredAt: new Date('2027-04-02T11:00:00.000Z'),
    }] });
    const details = await service.getSubjectTeacherApplication(teacherId, applicationId);
    assert.equal(details.application.eventName, 'Research Symposium');
    assert.equal(details.notification.notificationId, notificationId);
    assert.equal(details.attendanceConsidered, true);
    assert.equal(details.attendanceRecords[0].subjectTeacher.name, 'Riley Chen');
    assert.equal(captured.notificationOneFilter.recipient, teacherId);

    const unrelated = fixture({ applications: [approvedApplication], notifications: [] });
    await assert.rejects(unrelated.service.getSubjectTeacherApplication(otherTeacherId, applicationId), (error) => error.status === 404);
  });

  it('marks Attendance Considered once for an assigned teacher on an approved, notified application', async () => {
    const { captured, service } = fixture();
    const consideredAt = new Date('2027-04-03T12:00:00.000Z');
    const result = await service.markAttendanceConsidered(teacherId, applicationId, 'Riley Chen', consideredAt);
    assert.equal(result.applicationId, applicationId);
    assert.equal(result.attendanceConsidered.consideredAt, consideredAt);
    assert.deepEqual(captured.createdAttendance, { application: applicationId, subjectTeacher: teacherId, consideredAt });
    await assert.rejects(service.markAttendanceConsidered(teacherId, applicationId, 'Riley Chen', consideredAt), (error) => error.status === 409);
  });

  it('rejects attendance actions for applications that are not approved or not assigned', async () => {
    const notApproved = fixture({ applications: [{ ...approvedApplication, status: 'PENDING_HOD' }] });
    await assert.rejects(notApproved.service.markAttendanceConsidered(teacherId, applicationId), (error) => error.status === 409);
    const unassigned = fixture({ applications: [] });
    await assert.rejects(unassigned.service.markAttendanceConsidered(teacherId, applicationId), (error) => error.status === 404);
  });
});

describe('Subject Teacher API authentication and authorization', () => {
  it('requires authentication and rejects users without the SUBJECT_TEACHER role', async (context) => {
    const roles = { [teacherId]: 'SUBJECT_TEACHER', [studentUserId]: 'STUDENT', [otherTeacherId]: 'HOD' };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: { findById: (id) => ({ select: () => Promise.resolve({ _id: id, name: 'Test User', role: roles[id], status: 'ACTIVE' }) }) },
      verifyToken: (token) => ({ sub: token }),
    });
    const service = {
      getSubjectTeacherNotifications: async () => [],
      getSubjectTeacherApplication: async () => ({ application: toTestApplication(), notification: {}, attendanceRecords: [] }),
      markAttendanceConsidered: async () => ({ applicationId, attendanceConsidered: {} }),
    };
    const app = express();
    app.use('/api/subject-teacher', createSubjectTeacherRouter({
      authenticationMiddleware,
      controller: {
        notifications: async (req, res, next) => {
          try { res.json({ success: true, data: { notifications: await service.getSubjectTeacherNotifications(req.user.id) } }); } catch (error) { next(error); }
        },
        application: async (req, res, next) => {
          try { res.json({ success: true, data: await service.getSubjectTeacherApplication(req.user.id, req.params.applicationId) }); } catch (error) { next(error); }
        },
        attendanceConsidered: async (req, res, next) => {
          try { res.json({ success: true, data: await service.markAttendanceConsidered(req.user.id, req.params.applicationId) }); } catch (error) { next(error); }
        },
      },
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({ success: false, message: error.message, errors: error.errors ?? [] }));
    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/subject-teacher/notifications`;
    const request = (token) => fetch(url, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    assert.equal((await request()).status, 401);
    assert.equal((await request(studentUserId)).status, 403);
    assert.equal((await request(otherTeacherId)).status, 403);
    const allowed = await request(teacherId);
    assert.equal(allowed.status, 200);
    assert.deepEqual((await allowed.json()).data.notifications, []);

    const applicationUrl = url.replace('/notifications', `/applications/${applicationId}`);
    const unauthenticatedDetails = await fetch(applicationUrl);
    assert.equal(unauthenticatedDetails.status, 401);
    const forbiddenDetails = await fetch(applicationUrl, { headers: { authorization: `Bearer ${studentUserId}` } });
    assert.equal(forbiddenDetails.status, 403);
    const invalidId = await fetch(applicationUrl.replace(applicationId, 'not-an-id'), { headers: { authorization: `Bearer ${teacherId}` } });
    assert.equal(invalidId.status, 400);
    const detailsResponse = await fetch(applicationUrl, { headers: { authorization: `Bearer ${teacherId}` } });
    assert.equal(detailsResponse.status, 200);

    const attendanceUrl = `${applicationUrl}/attendance-considered`;
    const unauthenticatedAction = await fetch(attendanceUrl, { method: 'PATCH' });
    assert.equal(unauthenticatedAction.status, 401);
    const forbiddenAction = await fetch(attendanceUrl, { method: 'PATCH', headers: { authorization: `Bearer ${studentUserId}` } });
    assert.equal(forbiddenAction.status, 403);
    const marked = await fetch(attendanceUrl, { method: 'PATCH', headers: { authorization: `Bearer ${teacherId}` } });
    assert.equal(marked.status, 200);
  });
});

const toTestApplication = () => ({ applicationId, status: 'APPROVED' });

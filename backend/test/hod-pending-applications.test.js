import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createHodPendingApplicationsController } from '../src/features/applications/hod-pending.controller.js';
import { createHodPendingApplicationsService } from '../src/features/applications/hod-pending.service.js';

const hodId = '100000000000000000000001';
const otherHodId = '100000000000000000000002';
const studentUserId = '100000000000000000000003';
const departmentId = '200000000000000000000001';
const otherDepartmentId = '200000000000000000000002';
const sectionId = '300000000000000000000001';
const otherSectionId = '300000000000000000000002';
const creatorId = '400000000000000000000001';
const otherCreatorId = '400000000000000000000002';
const teammateId = '400000000000000000000003';

const chain = (result) => ({
  select() { return this; },
  populate() { return this; },
  sort() { return this; },
  lean() { return Promise.resolve(result); },
});

const student = (id, enrollmentNumber, name, classSection) => ({
  _id: id,
  enrollmentNumber,
  classSection,
  user: { _id: `${id.slice(0, 23)}1`, name, email: 'private@example.test', password: 'must-not-leak' },
});

const application = ({ id, createdBy, status = 'PENDING_HOD', applicationType = 'INDIVIDUAL', participants = [createdBy] }) => ({
  _id: id,
  createdBy,
  participants,
  status,
  applicationType,
  eventName: 'Campus Workshop',
  eventType: 'Workshop',
  organizer: 'Academic Council',
  eventLocation: 'Main Hall',
  startDate: new Date('2027-02-10T09:00:00.000Z'),
  endDate: new Date('2027-02-10T17:00:00.000Z'),
  purpose: 'Attend the workshop.',
  description: 'A useful workshop.',
  createdAt: new Date('2027-01-15T10:00:00.000Z'),
});

const fixture = ({ department = { _id: departmentId }, sections, students, applications }) => {
  const captured = {};
  const departmentModel = {
    findOne(filter) {
      captured.departmentFilter = filter;
      return chain(department);
    },
  };
  const classSectionModel = {
    find(filter) {
      captured.sectionFilter = filter;
      return chain(sections.filter((item) => item.department === filter.department && item.isActive));
    },
  };
  const studentModel = {
    find(filter) {
      captured.studentFilter = filter;
      const ids = new Set(filter.classSection.$in);
      return chain(students.filter((item) => ids.has(item.classSection) && item.isActive !== false));
    },
  };
  const applicationModel = {
    find(filter) {
      captured.applicationFilter = filter;
      const ids = new Set(filter.createdBy.$in);
      return chain(applications.filter((item) => item.status === filter.status && ids.has(item.createdBy._id)));
    },
  };
  return {
    captured,
    service: createHodPendingApplicationsService({ departmentModel, classSectionModel, studentModel, applicationModel }),
  };
};

const standardFixture = () => fixture({
  sections: [
    { _id: sectionId, department: departmentId, isActive: true },
    { _id: otherSectionId, department: otherDepartmentId, isActive: true },
  ],
  students: [
    student(creatorId, 'ENR-OWN-1', 'Own Student', sectionId),
    student(otherCreatorId, 'ENR-OTHER-1', 'Other Student', otherSectionId),
    student(teammateId, 'ENR-OTHER-2', 'Team Member', otherSectionId),
  ],
  applications: [
    application({ id: '500000000000000000000001', createdBy: student(creatorId, 'ENR-OWN-1', 'Own Student', sectionId) }),
    application({ id: '500000000000000000000002', createdBy: student(otherCreatorId, 'ENR-OTHER-1', 'Other Student', otherSectionId) }),
    application({ id: '500000000000000000000003', createdBy: student(creatorId, 'ENR-OWN-1', 'Own Student', sectionId), status: 'APPROVED' }),
    application({ id: '500000000000000000000004', createdBy: student(creatorId, 'ENR-OWN-1', 'Own Student', sectionId), status: 'PENDING_TG' }),
  ],
});

describe('HOD pending application listing', () => {
  it('returns only own-department PENDING_HOD applications with safe decision details', async () => {
    const { service } = standardFixture();
    const result = await service(hodId);
    assert.equal(result.length, 1);
    assert.deepEqual(result[0], {
      applicationId: '500000000000000000000001',
      status: 'PENDING_HOD',
      applicationType: 'INDIVIDUAL',
      eventName: 'Campus Workshop',
      eventType: 'Workshop',
      organizer: 'Academic Council',
      eventLocation: 'Main Hall',
      startDate: new Date('2027-02-10T09:00:00.000Z'),
      endDate: new Date('2027-02-10T17:00:00.000Z'),
      purpose: 'Attend the workshop.',
      description: 'A useful workshop.',
      createdAt: new Date('2027-01-15T10:00:00.000Z'),
      creator: { id: creatorId, name: 'Own Student', enrollmentNumber: 'ENR-OWN-1' },
      participants: [{ id: creatorId, name: 'Own Student', enrollmentNumber: 'ENR-OWN-1' }],
    });
    const serialized = JSON.stringify(result);
    assert.equal(serialized.includes('private@example.test'), false);
    assert.equal(serialized.includes('must-not-leak'), false);
  });

  it('resolves active department by HOD reference and queries only its sections and pending HOD applications', async () => {
    const { service, captured } = standardFixture();
    await service(hodId);
    assert.deepEqual(captured.departmentFilter, { hod: hodId, isActive: true });
    assert.deepEqual(captured.sectionFilter, { department: departmentId, isActive: true });
    assert.deepEqual(captured.applicationFilter, { createdBy: { $in: [creatorId] }, status: 'PENDING_HOD' });
  });

  it('routes a team application by its creator department and includes participant details', async () => {
    const ownCreator = student(creatorId, 'ENR-OWN-1', 'Own Student', sectionId);
    const otherParticipant = student(teammateId, 'ENR-OTHER-2', 'Team Member', otherSectionId);
    const { service, captured } = fixture({
      sections: [{ _id: sectionId, department: departmentId, isActive: true }, { _id: otherSectionId, department: otherDepartmentId, isActive: true }],
      students: [ownCreator],
      applications: [application({ id: '500000000000000000000005', createdBy: ownCreator, applicationType: 'TEAM', participants: [ownCreator, otherParticipant] })],
    });
    const result = await service(hodId);
    assert.deepEqual(captured.applicationFilter.createdBy.$in, [creatorId]);
    assert.equal(result[0].applicationType, 'TEAM');
    assert.deepEqual(result[0].participants, [
      { id: creatorId, name: 'Own Student', enrollmentNumber: 'ENR-OWN-1' },
      { id: teammateId, name: 'Team Member', enrollmentNumber: 'ENR-OTHER-2' },
    ]);
  });

  it('safely rejects an HOD with no active department', async () => {
    const { service } = fixture({ department: null, sections: [], students: [], applications: [] });
    await assert.rejects(service(hodId), (error) => error.status === 403 && error.errors.length === 0);
  });

  it('requires authentication and allows only the HOD role', async (context) => {
    const roles = { [hodId]: 'HOD', [studentUserId]: 'STUDENT', [otherHodId]: 'TEACHER_GUARDIAN' };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: { findById: (id) => ({ select: () => Promise.resolve({ _id: id, name: 'Test User', role: roles[id], status: 'ACTIVE' }) }) },
      verifyToken: (token) => ({ sub: token }),
    });
    const { service } = standardFixture();
    const app = express();
    app.use('/api/applications', createApplicationRouter({
      authenticationMiddleware,
      hodPendingApplicationsController: createHodPendingApplicationsController(service),
      pendingApplicationsController: (req, res) => res.json({ success: true }),
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({ success: false, message: error.message, errors: error.errors ?? [] }));
    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/applications/hod/pending`;
    const request = (token) => fetch(url, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    assert.equal((await request(null)).status, 401);
    assert.equal((await request(studentUserId)).status, 403);
    assert.equal((await request(otherHodId)).status, 403);
    const allowed = await request(hodId);
    assert.equal(allowed.status, 200);
    const body = await allowed.json();
    assert.equal(body.success, true);
    assert.equal(body.data.applications.length, 1);
    assert.equal(JSON.stringify(body).includes('password'), false);
    assert.equal(JSON.stringify(body).includes('private@example.test'), false);
  });
});

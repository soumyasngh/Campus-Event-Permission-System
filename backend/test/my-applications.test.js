import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createMyApplicationsController } from '../src/features/applications/my-applications.controller.js';
import { createMyApplicationsService } from '../src/features/applications/my-applications.service.js';

const studentUserId = '100000000000000000000001';
const otherStudentUserId = '100000000000000000000002';
const tgUserId = '100000000000000000000003';
const hodUserId = '100000000000000000000004';
const creatorId = '200000000000000000000001';
const otherCreatorId = '200000000000000000000002';
const participantId = '200000000000000000000003';

const student = (id, enrollmentNumber, name) => ({
  _id: id,
  enrollmentNumber,
  user: { _id: `${id.slice(0, 23)}1`, name, email: 'private@example.test', password: 'must-not-leak' },
});

const application = ({
  id,
  creator = student(creatorId, 'ENR-100', 'Student One'),
  status = 'PENDING_TG',
  createdAt = new Date('2027-01-15T10:00:00.000Z'),
  participants = [creator],
  rejectionReason,
} = {}) => ({
  _id: id,
  createdBy: creator,
  participants,
  applicationType: participants.length > 1 ? 'TEAM' : 'INDIVIDUAL',
  eventName: 'Campus Workshop',
  eventType: 'Workshop',
  organizer: 'Academic Council',
  eventLocation: 'Main Hall',
  startDate: new Date('2027-02-10T09:00:00.000Z'),
  endDate: new Date('2027-02-10T17:00:00.000Z'),
  purpose: 'Attend the workshop.',
  description: 'A useful workshop.',
  createdAt,
  status,
  ...(rejectionReason === undefined ? {} : { rejectionReason }),
});

const fixture = ({ studentRecord = { _id: creatorId }, applications = [] } = {}) => {
  const captured = {};
  const studentModel = {
    findOne(filter) {
      captured.studentFilter = filter;
      return { select(selection) { captured.studentSelect = selection; return { lean: () => Promise.resolve(studentRecord) }; } };
    },
  };
  const applicationModel = {
    find(filter) {
      captured.applicationFilter = filter;
      return {
        select(selection) {
          captured.applicationSelect = selection;
          return this;
        },
        populate(spec) {
          (captured.populate ??= []).push(spec);
          return this;
        },
        sort(sort) {
          captured.sort = sort;
          return this;
        },
        lean() {
          const found = applications.filter((record) => record.createdBy._id === filter.createdBy)
            .sort((a, b) => b.createdAt - a.createdAt);
          return Promise.resolve(found);
        },
      };
    },
  };
  return { captured, service: createMyApplicationsService({ studentModel, applicationModel }) };
};

describe('Student application tracking', () => {
  it('filters by the active authenticated creator and returns all statuses newest first', async () => {
    const statuses = ['DRAFT', 'PENDING_TG', 'PENDING_HOD', 'APPROVED', 'REJECTED'];
    const records = statuses.map((status, index) => application({
      id: `30000000000000000000000${index + 1}`,
      status,
      createdAt: new Date(`2027-01-${String(index + 10).padStart(2, '0')}T10:00:00.000Z`),
      ...(status === 'REJECTED' ? { rejectionReason: 'Incomplete details' } : {}),
    }));
    const { service, captured } = fixture({ applications: records });
    const result = await service(studentUserId);
    assert.deepEqual(captured.studentFilter, { user: studentUserId, isActive: true });
    assert.deepEqual(captured.applicationFilter, { createdBy: creatorId });
    assert.deepEqual(captured.sort, { createdAt: -1 });
    assert.deepEqual(result.map((record) => record.status), ['REJECTED', 'APPROVED', 'PENDING_HOD', 'PENDING_TG', 'DRAFT']);
    assert.deepEqual(result.map((record) => record.createdAt), [...result.map((record) => record.createdAt)].sort((a, b) => b - a));
    assert.equal(result[0].rejectionReason, 'Incomplete details');
    assert.equal(result.some((record) => record.rejectionReason !== undefined && record.status !== 'REJECTED'), false);
  });

  it('does not return applications where the student is only a team participant', async () => {
    const anotherCreator = student(otherCreatorId, 'ENR-200', 'Student Two');
    const teamApp = application({
      id: '300000000000000000000006',
      creator: anotherCreator,
      participants: [anotherCreator, student(creatorId, 'ENR-100', 'Student One')],
    });
    const ownApp = application({ id: '300000000000000000000007' });
    const { service, captured } = fixture({ applications: [teamApp, ownApp] });
    const result = await service(studentUserId);
    assert.deepEqual(captured.applicationFilter, { createdBy: creatorId });
    assert.deepEqual(result.map(({ applicationId }) => applicationId), ['300000000000000000000007']);
  });

  it('includes creator and participant details without exposing sensitive user fields', async () => {
    const creator = student(creatorId, 'ENR-100', 'Student One');
    const teammate = student(participantId, 'ENR-300', 'Student Three');
    const { service, captured } = fixture({ applications: [application({
      id: '300000000000000000000008',
      participants: [creator, teammate],
    })] });
    const [result] = await service(studentUserId);
    assert.deepEqual(result.creator, { id: creatorId, name: 'Student One', enrollmentNumber: 'ENR-100' });
    assert.deepEqual(result.participants, [
      { id: creatorId, name: 'Student One', enrollmentNumber: 'ENR-100' },
      { id: participantId, name: 'Student Three', enrollmentNumber: 'ENR-300' },
    ]);
    assert.deepEqual(captured.populate.map(({ path }) => path), ['createdBy', 'participants']);
    assert.equal(JSON.stringify(result).includes('private@example.test'), false);
    assert.equal(JSON.stringify(result).includes('must-not-leak'), false);
  });

  it('returns an empty list when there are no created applications', async () => {
    const { service } = fixture();
    assert.deepEqual(await service(studentUserId), []);
  });

  it('handles a missing active Student record', async () => {
    const { service } = fixture({ studentRecord: null });
    await assert.rejects(service(studentUserId), (error) => error.status === 403 && error.errors.length === 0);
  });

  it('requires authentication and allows only STUDENT users', async (context) => {
    const roles = {
      [studentUserId]: 'STUDENT',
      [otherStudentUserId]: 'STUDENT',
      [tgUserId]: 'TEACHER_GUARDIAN',
      [hodUserId]: 'HOD',
    };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: { findById: (id) => ({ select: () => Promise.resolve({ _id: id, name: 'Test User', role: roles[id], status: 'ACTIVE' }) }) },
      verifyToken: (token) => ({ sub: token }),
    });
    const { service } = fixture({ applications: [application({ id: '300000000000000000000009' })] });
    const app = express();
    app.use('/api/applications', createApplicationRouter({
      authenticationMiddleware,
      myApplicationsController: createMyApplicationsController(service),
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Internal server error',
      errors: Array.isArray(error.errors) ? error.errors : [],
    }));
    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/applications/my`;
    const request = (token) => fetch(url, { headers: token ? { authorization: `Bearer ${token}` } : {} });

    assert.equal((await request(null)).status, 401);
    assert.equal((await request(tgUserId)).status, 403);
    assert.equal((await request(hodUserId)).status, 403);
    const allowed = await request(studentUserId);
    assert.equal(allowed.status, 200);
    const body = await allowed.json();
    assert.equal(body.success, true);
    assert.equal(body.data.applications.length, 1);
    assert.equal(JSON.stringify(body).includes('private@example.test'), false);
    assert.equal(JSON.stringify(body).includes('password'), false);
  });
});

import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createHodDecisionController } from '../src/features/applications/hod-decision.controller.js';
import { createHodDecisionService } from '../src/features/applications/hod-decision.service.js';
import { hodDecisionBodySchema } from '../src/features/applications/hod-decision.validation.js';

const hodId = '100000000000000000000001';
const otherHodId = '100000000000000000000002';
const studentUserId = '100000000000000000000003';
const departmentId = '200000000000000000000001';
const otherDepartmentId = '200000000000000000000002';
const sectionId = '300000000000000000000001';
const otherSectionId = '300000000000000000000002';
const creatorId = '400000000000000000000001';
const otherCreatorId = '400000000000000000000002';
const applicationId = '500000000000000000000001';

const query = (result) => ({
  select() { return this; },
  session() { return this; },
  lean() { return Promise.resolve(result); },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const application = ({ id = applicationId, createdBy = creatorId, status = 'PENDING_HOD', rejectionReason } = {}) => ({
  _id: id,
  createdBy,
  status,
  ...(rejectionReason === undefined ? {} : { rejectionReason }),
  applicationType: 'INDIVIDUAL',
  eventName: 'Campus Workshop',
  eventType: 'Workshop',
  organizer: 'Academic Council',
  eventLocation: 'Main Hall',
  startDate: new Date('2027-02-10T09:00:00.000Z'),
  endDate: new Date('2027-02-10T17:00:00.000Z'),
  purpose: 'Attend the workshop.',
  createdAt: new Date('2027-01-15T10:00:00.000Z'),
  updatedAt: new Date('2027-01-15T10:00:00.000Z'),
});

const fixture = ({ department = { _id: departmentId }, sections, students, applications = [application()], notificationService = async () => 0, transactionRunner = (operation) => operation(null) } = {}) => {
  const captured = {};
  const departmentModel = {
    findOne(filter) { captured.departmentFilter = filter; return query(department); },
  };
  const classSectionModel = {
    find(filter) {
      captured.sectionFilter = filter;
      return query(sections ?? [{ _id: sectionId, department: departmentId, isActive: true }]);
    },
  };
  const studentModel = {
    find(filter) {
      captured.studentFilter = filter;
      return query(students ?? [{ _id: creatorId, classSection: sectionId, isActive: true }]);
    },
  };
  const applicationModel = {
    findOneAndUpdate(filter, update, options) {
      captured.updateFilter = filter;
      captured.update = update;
      captured.options = options;
      const target = applications.find((item) => item._id === filter._id
        && item.status === filter.status
        && filter.createdBy.$in.includes(item.createdBy));
      if (!target) return query(null);
      target.status = update.$set.status;
      if (update.$unset?.rejectionReason) delete target.rejectionReason;
      if (update.$set.rejectionReason !== undefined) target.rejectionReason = update.$set.rejectionReason;
      return query(target);
    },
    findOne(filter) {
      captured.existingFilter = filter;
      return query(applications.find((item) => item._id === filter._id && filter.createdBy.$in.includes(item.createdBy)) ?? null);
    },
  };
  return {
    captured,
    applications,
    service: createHodDecisionService({
      departmentModel,
      classSectionModel,
      studentModel,
      applicationModel,
      notificationService,
      transactionRunner,
    }),
  };
};

const decide = (service, overrides = {}) => service({ hodUserId: hodId, applicationId, decision: 'APPROVE', ...overrides });

describe('HOD application decisions', () => {
  it('approves a pending application with one atomic conditional update', async () => {
    const { service, captured } = fixture();
    const result = await decide(service);
    assert.equal(result.status, 'APPROVED');
    assert.equal(result.applicationId, applicationId);
    assert.deepEqual(captured.departmentFilter, { hod: hodId, isActive: true });
    assert.deepEqual(captured.sectionFilter, { department: departmentId, isActive: true });
    assert.deepEqual(captured.updateFilter, { _id: applicationId, createdBy: { $in: [creatorId] }, status: 'PENDING_HOD' });
    assert.deepEqual(captured.update, { $set: { status: 'APPROVED' }, $unset: { rejectionReason: 1 } });
    assert.deepEqual(captured.options, { new: true, runValidators: true });
  });

  it('creates subject teacher notifications only after a successful HOD approval', async () => {
    const notifications = [];
    const { service } = fixture({
      notificationService: async (details) => { notifications.push(details); },
    });
    const result = await decide(service);
    assert.equal(result.status, 'APPROVED');
    assert.deepEqual(notifications, [{
      applicationId,
      creatorStudentId: creatorId,
      departmentId,
      session: null,
    }]);
  });

  it('performs approval and notification writes with the same transaction session', async () => {
    const transactionSession = { id: 'transaction-session' };
    const { service, captured } = fixture({
      notificationService: async ({ session }) => assert.equal(session, transactionSession),
      transactionRunner: (operation) => operation(transactionSession),
    });
    await decide(service);
    assert.equal(captured.options.session, transactionSession);
  });

  it('rejects with a trimmed reason', async () => {
    const notifications = [];
    const { service, applications } = fixture({ notificationService: async (details) => notifications.push(details) });
    const result = await decide(service, { decision: 'REJECT', rejectionReason: '  Missing details  ' });
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.rejectionReason, 'Missing details');
    assert.equal(applications[0].rejectionReason, 'Missing details');
    assert.deepEqual(notifications, []);
  });

  it('clears an old rejection reason when approving', async () => {
    const { service } = fixture({ applications: [application({ rejectionReason: 'Old reason' })] });
    assert.equal((await decide(service)).rejectionReason, undefined);
  });

  it('does not decide applications outside the HOD department', async () => {
    const { service, captured } = fixture({
      sections: [{ _id: sectionId, department: departmentId, isActive: true }],
      students: [{ _id: creatorId, classSection: sectionId, isActive: true }],
      applications: [application({ createdBy: otherCreatorId })],
    });
    await assert.rejects(decide(service), (error) => error.status === 404);
    assert.deepEqual(captured.updateFilter.createdBy.$in, [creatorId]);
  });

  it('returns 404 for a missing application', async () => {
    const { service } = fixture({ applications: [] });
    await assert.rejects(decide(service), (error) => error.status === 404);
  });

  it('returns 409 for an application that is no longer pending', async () => {
    const { service } = fixture({ applications: [application({ status: 'APPROVED' })] });
    await assert.rejects(decide(service), (error) => error.status === 409);
  });

  it('prevents a repeated decision through the conditional update status predicate', async () => {
    const { service, captured } = fixture();
    await decide(service);
    await assert.rejects(decide(service), (error) => error.status === 409);
    assert.equal(captured.updateFilter.status, 'PENDING_HOD');
  });

  it('rejects decisions when the HOD has no active department', async () => {
    const { service } = fixture({ department: null, sections: [], students: [], applications: [] });
    await assert.rejects(decide(service), (error) => error.status === 403 && error.errors.length === 0);
  });

  it('validates rejection reason and decision values', () => {
    assert.equal(hodDecisionBodySchema.safeParse({ decision: 'REJECT' }).success, false);
    assert.equal(hodDecisionBodySchema.safeParse({ decision: 'REJECT', rejectionReason: '  ' }).success, false);
    assert.equal(hodDecisionBodySchema.safeParse({ decision: 'NOPE' }).success, false);
    assert.equal(hodDecisionBodySchema.safeParse({ decision: 'APPROVE', status: 'APPROVED' }).success, false);
    assert.equal(hodDecisionBodySchema.safeParse({ decision: 'REJECT', rejectionReason: '  reason  ' }).data.rejectionReason, 'reason');
  });
});

describe('HOD decision API authentication, authorization, and validation', () => {
  it('requires an authenticated HOD and rejects malformed IDs or bodies', async (context) => {
    const roles = { [hodId]: 'HOD', [studentUserId]: 'STUDENT', [otherHodId]: 'TEACHER_GUARDIAN' };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: { findById: (id) => ({ select: () => Promise.resolve({ _id: id, name: 'Test User', role: roles[id], status: 'ACTIVE' }) }) },
      verifyToken: (token) => ({ sub: token }),
    });
    const { service } = fixture();
    const app = express();
    app.use(express.json());
    app.use('/api/applications', createApplicationRouter({
      authenticationMiddleware,
      hodDecisionApplicationController: createHodDecisionController(service),
      hodPendingApplicationsController: (req, res) => res.json({ success: true }),
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Internal server error',
      errors: Array.isArray(error.errors) ? error.errors : [],
    }));
    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/applications/${applicationId}/hod-decision`;
    const request = (token, body, target = url) => fetch(target, {
      method: 'PATCH',
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    assert.equal((await request(null, { decision: 'APPROVE' })).status, 401);
    assert.equal((await request(studentUserId, { decision: 'APPROVE' })).status, 403);
    assert.equal((await request(otherHodId, { decision: 'APPROVE' })).status, 403);
    assert.equal((await request(hodId, { decision: 'APPROVE' }, url.replace(applicationId, 'bad-id'))).status, 400);
    assert.equal((await request(hodId, { decision: 'REJECT' })).status, 400);
    assert.equal((await request(hodId, { decision: 'REJECT', rejectionReason: '   ' })).status, 400);
    assert.equal((await request(hodId, { decision: 'INVALID' })).status, 400);

    const allowed = await request(hodId, { decision: 'APPROVE' });
    assert.equal(allowed.status, 200);
    const body = await allowed.json();
    assert.equal(body.data.application.status, 'APPROVED');
    assert.equal('email' in body.data.application, false);
  });
});

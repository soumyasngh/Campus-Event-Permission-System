import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createTgDecisionController } from '../src/features/applications/tg-decision.controller.js';
import { createTgDecisionService } from '../src/features/applications/tg-decision.service.js';
import { tgDecisionBodySchema } from '../src/features/applications/tg-decision.validation.js';

const tgId = '100000000000000000000001';
const otherTgId = '100000000000000000000002';
const studentUserId = '100000000000000000000003';
const hodUserId = '100000000000000000000004';
const adminUserId = '100000000000000000000005';
const tgSectionId = '200000000000000000000001';
const otherSectionId = '200000000000000000000002';
const creatorId = '300000000000000000000001';
const otherCreatorId = '300000000000000000000002';
const teammateId = '300000000000000000000003';
const applicationId = '400000000000000000000001';

const student = (id, classSection) => ({ _id: id, classSection, isActive: true });
const application = ({
  id = applicationId,
  createdBy = creatorId,
  status = 'PENDING_TG',
  applicationType = 'INDIVIDUAL',
  participants = [createdBy],
} = {}) => ({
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
  createdAt: new Date('2027-01-15T10:00:00.000Z'),
  updatedAt: new Date('2027-01-15T10:00:00.000Z'),
});

const query = (result) => ({
  select() { return this; },
  lean() { return Promise.resolve(result); },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const fixture = ({ applications = [application()], sections, students } = {}) => {
  const captured = {};
  const classSectionModel = {
    find(filter) {
      captured.sectionFilter = filter;
      return query((sections ?? [
        { _id: tgSectionId, teacherGuardian: tgId, isActive: true },
        { _id: otherSectionId, teacherGuardian: otherTgId, isActive: true },
      ]).filter((section) => section.teacherGuardian === filter.teacherGuardian && section.isActive));
    },
  };
  const studentModel = {
    find(filter) {
      captured.studentFilter = filter;
      const sectionIds = new Set(filter.classSection.$in);
      return query((students ?? [
        student(creatorId, tgSectionId),
        student(otherCreatorId, otherSectionId),
        student(teammateId, otherSectionId),
      ]).filter((record) => sectionIds.has(record.classSection) && record.isActive));
    },
  };
  const applicationModel = {
    findOneAndUpdate(filter, update, options) {
      captured.updateFilter = filter;
      captured.update = update;
      captured.options = options;
      const creatorIds = new Set(filter.createdBy.$in);
      const target = applications.find((item) => item._id === filter._id
        && item.status === filter.status
        && creatorIds.has(item.createdBy));
      if (!target) return query(null);
      if (update.$set.status) target.status = update.$set.status;
      if (update.$unset?.rejectionReason) delete target.rejectionReason;
      if (update.$set.rejectionReason !== undefined) target.rejectionReason = update.$set.rejectionReason;
      return query(target);
    },
    findOne(filter) {
      const creatorIds = new Set(filter.createdBy.$in);
      return query(applications.find((item) => item._id === filter._id && creatorIds.has(item.createdBy)) ?? null);
    },
  };
  return {
    captured,
    applications,
    service: createTgDecisionService({ classSectionModel, studentModel, applicationModel }),
  };
};

const decide = (service, overrides = {}) => service({
  teacherGuardianUserId: tgId,
  applicationId,
  decision: 'APPROVE',
  ...overrides,
});

describe('Teacher Guardian application decisions', () => {
  it('approves a pending application and returns PENDING_HOD', async () => {
    const { service, captured } = fixture();
    const result = await decide(service);

    assert.equal(result.status, 'PENDING_HOD');
    assert.equal(result.applicationId, applicationId);
    assert.deepEqual(captured.updateFilter, {
      _id: applicationId,
      createdBy: { $in: [creatorId] },
      status: 'PENDING_TG',
    });
    assert.deepEqual(captured.options, { new: true, runValidators: true });
  });

  it('removes an old rejection reason when approving', async () => {
    const record = application();
    record.rejectionReason = 'Old reason';
    const { service } = fixture({ applications: [record] });
    const result = await decide(service);
    assert.equal(result.rejectionReason, undefined);
  });

  it('rejects a pending application and stores the trimmed reason', async () => {
    const { service, applications } = fixture();
    const result = await decide(service, { decision: 'REJECT', rejectionReason: '  Missing details  ' });
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.rejectionReason, 'Missing details');
    assert.equal(applications[0].rejectionReason, 'Missing details');
  });

  it('requires a reason for rejection and rejects whitespace-only reasons', () => {
    assert.equal(tgDecisionBodySchema.safeParse({ decision: 'REJECT' }).success, false);
    assert.equal(tgDecisionBodySchema.safeParse({ decision: 'REJECT', rejectionReason: '   ' }).success, false);
  });

  it('rejects invalid decision values and extra request fields', () => {
    assert.equal(tgDecisionBodySchema.safeParse({ decision: 'MAYBE' }).success, false);
    assert.equal(tgDecisionBodySchema.safeParse({ decision: 'APPROVE', status: 'PENDING_HOD' }).success, false);
    assert.equal(tgDecisionBodySchema.safeParse({ decision: 'APPROVE', rejectionReason: 'not allowed' }).success, false);
  });

  it('does not allow a TG to decide an application created by another section', async () => {
    const { service, captured } = fixture({ applications: [application({ createdBy: otherCreatorId })] });
    await assert.rejects(decide(service), (error) => error.status === 404);
    assert.deepEqual(captured.updateFilter.createdBy.$in, [creatorId]);
  });

  it('uses the team application creator section and ignores participant sections', async () => {
    const teamApplication = application({ applicationType: 'TEAM', participants: [creatorId, teammateId] });
    const { service, captured } = fixture({ applications: [teamApplication] });
    const result = await decide(service);
    assert.equal(result.status, 'PENDING_HOD');
    assert.deepEqual(captured.updateFilter.createdBy.$in, [creatorId]);
    assert.deepEqual(captured.studentFilter.classSection.$in, [tgSectionId]);
  });

  it('does not act on an application outside PENDING_TG', async () => {
    const { service } = fixture({ applications: [application({ status: 'PENDING_HOD' })] });
    await assert.rejects(decide(service), (error) => error.status === 409);
  });

  it('rejects a second decision after the first atomic update', async () => {
    const { service } = fixture();
    await decide(service);
    await assert.rejects(decide(service), (error) => error.status === 409);
  });

  it('rejects targets outside the TG assigned sections', async () => {
    const { service } = fixture({
      sections: [{ _id: otherSectionId, teacherGuardian: otherTgId, isActive: true }],
      students: [student(otherCreatorId, otherSectionId)],
      applications: [application({ createdBy: otherCreatorId })],
    });
    await assert.rejects(service({
      teacherGuardianUserId: tgId,
      applicationId,
      decision: 'APPROVE',
    }), (error) => error.status === 404);
  });
});

describe('TG decision API validation and authorization', () => {
  it('validates IDs and bodies, enforces TG-only access, and returns the updated status', async (context) => {
    const roles = {
      [tgId]: 'TEACHER_GUARDIAN',
      [studentUserId]: 'STUDENT',
      [hodUserId]: 'HOD',
      [adminUserId]: 'ADMIN',
    };
    const userModel = {
      findById(id) {
        return { select: () => Promise.resolve({
          _id: id,
          name: 'Test User',
          email: 'test@example.test',
          role: roles[id],
          status: 'ACTIVE',
        }) };
      },
    };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel,
      verifyToken: (token) => ({ sub: token }),
    });
    const { service } = fixture();
    const app = express();
    app.use(express.json());
    app.use('/api/applications', createApplicationRouter({
      authenticationMiddleware,
      tgDecisionApplicationController: createTgDecisionController(service),
      pendingApplicationsController: (req, res) => res.json({ success: true }),
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Internal server error',
      errors: Array.isArray(error.errors) ? error.errors : [],
    }));

    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/applications/${applicationId}/tg-decision`;
    const request = (token, body, raw = false) => fetch(url, {
      method: 'PATCH',
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined || raw ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : raw ? { body: '{bad json' } : {}),
    });

    const unauthenticated = await request(null, { decision: 'APPROVE' });
    assert.equal(unauthenticated.status, 401);
    for (const id of [studentUserId, hodUserId, adminUserId]) {
      assert.equal((await request(id, { decision: 'APPROVE' })).status, 403);
    }

    const invalidId = await fetch(url.replace(applicationId, 'not-an-id'), {
      method: 'PATCH', headers: { authorization: `Bearer ${tgId}`, 'content-type': 'application/json' },
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    assert.equal(invalidId.status, 400);
    assert.deepEqual((await invalidId.json()).errors[0].field, 'applicationId');

    for (const invalidBody of [
      {},
      { decision: 'REJECT' },
      { decision: 'REJECT', rejectionReason: '  ' },
      { decision: 'NOPE' },
      { decision: 'APPROVE', status: 'PENDING_HOD' },
    ]) {
      assert.equal((await request(tgId, invalidBody)).status, 400);
    }
    assert.equal((await request(tgId, undefined, true)).status, 400);

    const approved = await request(tgId, { decision: 'APPROVE' });
    assert.equal(approved.status, 200);
    const response = await approved.json();
    assert.equal(response.success, true);
    assert.equal(response.data.application.status, 'PENDING_HOD');
    assert.equal('email' in response.data.application, false);
  });
});

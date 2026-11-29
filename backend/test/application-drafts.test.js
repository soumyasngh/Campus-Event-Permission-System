import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createApplicationDraftService } from '../src/features/applications/application-draft.service.js';
import { applicationDraftSchema } from '../src/features/applications/application-draft.validation.js';

const userId = '100000000000000000000001';
const studentId = '200000000000000000000001';
const applicationId = '300000000000000000000001';
const validFields = {
  eventName: 'Campus Forum', eventType: 'Conference', organizer: 'College', eventLocation: 'Hall',
  startDate: '2027-05-02', endDate: '2027-05-03', purpose: 'Present research', description: 'Optional details',
};

const query = (value) => ({
  select() { return this; },
  lean() { return Promise.resolve(value); },
});

describe('individual application drafts', () => {
  it('accepts partial drafts but validates provided dates and rejects unsupported fields', () => {
    assert.equal(applicationDraftSchema.safeParse({ eventName: 'In progress' }).success, true);
    assert.equal(applicationDraftSchema.safeParse({ ...validFields, endDate: '2027-05-01' }).success, false);
    assert.equal(applicationDraftSchema.safeParse({ applicationType: 'TEAM' }).success, false);
  });

  it('creates a DRAFT owned by the active student and includes no client-controlled state', async () => {
    class FakeApplication {
      constructor(fields) { Object.assign(this, fields); this._id = applicationId; }
      async save() { return this; }
    }
    const studentModel = { findOne: () => ({ select: () => Promise.resolve({ _id: studentId }) }) };
    const service = createApplicationDraftService({ studentModel, applicationModel: FakeApplication });
    const draft = await service.create({ userId, draftData: { eventName: '  In progress  ' } });
    assert.equal(draft.applicationId, applicationId);
    assert.equal(draft.applicationType, 'INDIVIDUAL');
    assert.equal(draft.status, 'DRAFT');
    assert.equal(draft.eventName, '  In progress  ');
    assert.equal(draft.password, undefined);
  });

  it('updates only an owned individual DRAFT using an atomic status predicate', async () => {
    let filter;
    let update;
    const applicationModel = {
      findOneAndUpdate(queryFilter, queryUpdate) {
        filter = queryFilter;
        update = queryUpdate;
        return query({ _id: applicationId, applicationType: 'INDIVIDUAL', status: 'DRAFT', ...validFields });
      },
    };
    const studentModel = { findOne: () => ({ select: () => Promise.resolve({ _id: studentId }) }) };
    const service = createApplicationDraftService({ studentModel, applicationModel });
    await service.update({ userId, applicationId, draftData: { eventName: 'Updated' } });
    assert.deepEqual(filter, { _id: applicationId, createdBy: studentId, applicationType: 'INDIVIDUAL', status: 'DRAFT' });
    assert.deepEqual(update, { $set: { eventName: 'Updated' } });
  });

  it('submits only a complete owned draft and conditionally changes it to PENDING_TG', async () => {
    let updateFilter;
    const draft = { _id: applicationId, ...validFields };
    const applicationModel = {
      findOne: () => query(draft),
      findOneAndUpdate(filter, update) {
        updateFilter = filter;
        assert.deepEqual(update, { $set: { status: 'PENDING_TG', participants: [studentId] } });
        return { select: () => Promise.resolve({ _id: applicationId, status: 'PENDING_TG', applicationType: 'INDIVIDUAL' }) };
      },
    };
    const studentModel = { findOne: () => ({ select: () => Promise.resolve({ _id: studentId }) }) };
    const service = createApplicationDraftService({ studentModel, applicationModel });
    const submitted = await service.submit({ userId, applicationId });
    assert.deepEqual(updateFilter, { _id: applicationId, createdBy: studentId, applicationType: 'INDIVIDUAL', status: 'DRAFT' });
    assert.deepEqual(submitted, { applicationId, status: 'PENDING_TG', applicationType: 'INDIVIDUAL' });
  });

  it('does not submit an incomplete draft or a draft without an active Student', async () => {
    const applicationModel = { findOne: () => query({ _id: applicationId, eventName: 'Only a title' }) };
    const studentModel = { findOne: () => ({ select: () => Promise.resolve({ _id: studentId }) }) };
    const service = createApplicationDraftService({ studentModel, applicationModel });
    await assert.rejects(service.submit({ userId, applicationId }), (error) => error.status === 400);

    const inactiveService = createApplicationDraftService({
      studentModel: { findOne: () => ({ select: () => Promise.resolve(null) }) },
      applicationModel,
    });
    await assert.rejects(inactiveService.get({ userId, applicationId }), (error) => error.status === 403);
  });

  it('protects draft endpoints with authentication and STUDENT authorization', async (context) => {
    const roles = { [userId]: 'STUDENT', '100000000000000000000002': 'HOD' };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: { findById: (id) => ({ select: () => Promise.resolve({ _id: id, role: roles[id], status: 'ACTIVE' }) }) },
      verifyToken: (token) => ({ sub: token }),
    });
    const draftController = {
      create: (req, res) => res.status(201).json({ success: true, userId: req.user.id }),
      get: (req, res) => res.status(200).json({ success: true, id: req.params.applicationId }),
      update: (req, res) => res.status(200).json({ success: true }),
      submit: (req, res) => res.status(200).json({ success: true }),
    };
    const app = express();
    app.use(express.json());
    app.use('/api/applications', createApplicationRouter({ authenticationMiddleware, draftController }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({ success: false, message: error.message, errors: error.errors || [] }));
    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const base = `http://127.0.0.1:${server.address().port}/api/applications/drafts`;
    const request = (path, token) => fetch(`${base}${path}`, { method: 'POST', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' }, body: '{}' });
    assert.equal((await request('', null)).status, 401);
    assert.equal((await request('', '100000000000000000000002')).status, 403);
    assert.equal((await request('', userId)).status, 201);
    assert.equal((await request(`/${applicationId}/submit`, userId)).status, 200);
  });
});

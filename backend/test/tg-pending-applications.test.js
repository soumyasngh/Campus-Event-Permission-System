import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createTgPendingApplicationsService } from '../src/features/applications/tg-pending.service.js';

const tgUserId = '100000000000000000000001';
const otherTgUserId = '100000000000000000000002';
const studentUserId = '100000000000000000000003';
const hodUserId = '100000000000000000000004';
const adminUserId = '100000000000000000000005';
const ownSectionId = '200000000000000000000001';
const otherSectionId = '200000000000000000000002';
const ownCreatorId = '300000000000000000000001';
const otherCreatorId = '300000000000000000000002';
const teammateId = '300000000000000000000003';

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

const application = ({
  id,
  createdBy,
  status = 'PENDING_TG',
  applicationType = 'INDIVIDUAL',
  participants = [createdBy],
  eventName = 'Campus Workshop',
}) => ({
  _id: id,
  createdBy,
  participants,
  status,
  applicationType,
  eventName,
  eventType: 'Workshop',
  organizer: 'Academic Council',
  eventLocation: 'Main Hall',
  startDate: new Date('2027-02-10T09:00:00.000Z'),
  endDate: new Date('2027-02-10T17:00:00.000Z'),
  purpose: 'Attend the workshop.',
  createdAt: new Date('2027-01-15T10:00:00.000Z'),
});

const fixture = ({ sections, students, applications }) => {
  const captured = {};
  const classSectionModel = {
    find(filter) {
      captured.classSectionFilter = filter;
      return chain(sections.filter((item) => item.isActive && item.teacherGuardian === filter.teacherGuardian));
    },
  };
  const studentModel = {
    find(filter) {
      captured.studentFilter = filter;
      const sectionIds = new Set(filter.classSection.$in);
      return chain(students.filter((item) => sectionIds.has(item.classSection)));
    },
  };
  const applicationModel = {
    find(filter) {
      captured.applicationFilter = filter;
      const creatorIds = new Set(filter.createdBy.$in);
      return chain(applications.filter((item) => (
        item.status === filter.status && creatorIds.has(item.createdBy._id)
      )));
    },
  };

  return {
    captured,
    service: createTgPendingApplicationsService({ classSectionModel, studentModel, applicationModel }),
  };
};

const standardFixture = (overrides = {}) => fixture({
  sections: [
    { _id: ownSectionId, teacherGuardian: tgUserId, isActive: true },
    { _id: otherSectionId, teacherGuardian: otherTgUserId, isActive: true },
  ],
  students: [
    student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId),
    student(otherCreatorId, 'ENR-OTHER-1', 'Other Student', otherSectionId),
    student(teammateId, 'ENR-OTHER-2', 'Team Member', otherSectionId),
  ],
  applications: [
    application({ id: '400000000000000000000001', createdBy: student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId) }),
    application({ id: '400000000000000000000002', createdBy: student(otherCreatorId, 'ENR-OTHER-1', 'Other Student', otherSectionId) }),
    application({
      id: '400000000000000000000003',
      createdBy: student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId),
      status: 'PENDING_HOD',
    }),
    application({
      id: '400000000000000000000005',
      createdBy: student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId),
      status: 'DRAFT',
    }),
  ],
  ...overrides,
});

describe('Teacher Guardian pending application listing', () => {
  it('returns pending applications for the authenticated TG with safe creator and participant details', async () => {
    const { service } = standardFixture();
    const result = await service(tgUserId);

    assert.equal(result.length, 1);
    assert.deepEqual(result[0], {
      applicationId: '400000000000000000000001',
      status: 'PENDING_TG',
      applicationType: 'INDIVIDUAL',
      eventName: 'Campus Workshop',
      eventType: 'Workshop',
      organizer: 'Academic Council',
      eventLocation: 'Main Hall',
      startDate: new Date('2027-02-10T09:00:00.000Z'),
      endDate: new Date('2027-02-10T17:00:00.000Z'),
      purpose: 'Attend the workshop.',
      createdAt: new Date('2027-01-15T10:00:00.000Z'),
      creator: { id: ownCreatorId, name: 'Own Student', enrollmentNumber: 'ENR-OWN-1' },
      participants: [{ id: ownCreatorId, name: 'Own Student', enrollmentNumber: 'ENR-OWN-1' }],
    });
    assert.equal(JSON.stringify(result).includes('private@example.test'), false);
    assert.equal(JSON.stringify(result).includes('must-not-leak'), false);
  });

  it('queries only active ClassSections assigned to the authenticated TG', async () => {
    const { service, captured } = standardFixture();
    await service(tgUserId);

    assert.deepEqual(captured.classSectionFilter, { teacherGuardian: tgUserId, isActive: true });
  });

  it('excludes applications created by students in another TG\'s ClassSection', async () => {
    const { service } = standardFixture();
    const result = await service(tgUserId);
    assert.equal(result.some((item) => item.creator.enrollmentNumber === 'ENR-OTHER-1'), false);
  });

  it('queries only applications with status PENDING_TG', async () => {
    const { service, captured } = standardFixture();
    const result = await service(tgUserId);
    assert.equal(captured.applicationFilter.status, 'PENDING_TG');
    assert.equal(result.some((item) => item.status === 'PENDING_HOD'), false);
    assert.equal(result.some((item) => item.status === 'DRAFT'), false);
  });

  it('routes team applications by creator ClassSection, not by participant sections', async () => {
    const ownCreator = student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId);
    const otherParticipant = student(teammateId, 'ENR-OTHER-2', 'Team Member', otherSectionId);
    const { service, captured } = fixture({
      sections: [
        { _id: ownSectionId, teacherGuardian: tgUserId, isActive: true },
        { _id: otherSectionId, teacherGuardian: otherTgUserId, isActive: true },
      ],
      students: [ownCreator, student(otherCreatorId, 'ENR-OTHER-1', 'Other Student', otherSectionId)],
      applications: [application({
        id: '400000000000000000000004',
        createdBy: ownCreator,
        applicationType: 'TEAM',
        participants: [ownCreator, otherParticipant],
      })],
    });

    const result = await service(tgUserId);
    assert.deepEqual(captured.applicationFilter.createdBy.$in, [ownCreatorId]);
    assert.equal(result.length, 1);
    assert.deepEqual(result[0].participants.map((item) => item.id), [ownCreatorId, teammateId]);
  });

  it('returns an empty applications array when no pending applications match', async () => {
    const { service } = fixture({
      sections: [{ _id: ownSectionId, teacherGuardian: tgUserId, isActive: true }],
      students: [student(ownCreatorId, 'ENR-OWN-1', 'Own Student', ownSectionId)],
      applications: [],
    });
    assert.deepEqual(await service(tgUserId), []);
  });

  it('requires authentication and explicitly allows only the TEACHER_GUARDIAN role', async (context) => {
    const roles = {
      [tgUserId]: 'TEACHER_GUARDIAN',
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
    const pendingApplicationsController = (req, res) => res.status(200).json({
      success: true,
      message: 'Pending applications retrieved successfully.',
      data: { applications: [{ applicationId: 'pending-app' }] },
    });
    const app = express();
    app.use('/api/applications', createApplicationRouter({
      authenticationMiddleware,
      pendingApplicationsController,
    }));

    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/applications/tg/pending`;
    const request = (token) => fetch(url, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

    const unauthenticated = await request(null);
    assert.equal(unauthenticated.status, 401);
    assert.deepEqual(await unauthenticated.json(), {
      success: false,
      message: 'Authentication required.',
      errors: [],
    });

    for (const nonTgUserId of [studentUserId, hodUserId, adminUserId]) {
      const forbidden = await request(nonTgUserId);
      assert.equal(forbidden.status, 403);
      assert.deepEqual(await forbidden.json(), {
        success: false,
        message: 'You do not have permission to access this resource.',
        errors: [],
      });
    }

    const allowed = await request(tgUserId);
    assert.equal(allowed.status, 200);
    const body = await allowed.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.data.applications, [{ applicationId: 'pending-app' }]);
  });
});

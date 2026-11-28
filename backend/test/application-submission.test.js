import assert from 'node:assert/strict';
import express from 'express';
import { describe, it } from 'node:test';
import { createServer } from 'node:http';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createApplicationController } from '../src/features/applications/application.controller.js';
import { applicationSubmissionSchema } from '../src/features/applications/application.validation.js';
import { createApplicationRouter } from '../src/features/applications/application.routes.js';
import { createApplicationService } from '../src/features/applications/application.service.js';

const creatorId = '507f1f77bcf86cd799439011';
const otherStudentId = '507f1f77bcf86cd799439012';
const studentUserId = '507f1f77bcf86cd799439021';
const teacherUserId = '507f1f77bcf86cd799439022';

const validRequest = {
  applicationType: 'INDIVIDUAL',
  participants: [],
  eventName: 'Hackathon 2026',
  eventType: 'Hackathon',
  organizer: 'XYZ Organization',
  eventLocation: 'Delhi',
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  description: 'A national-level hackathon',
  purpose: 'Represent the college at the event',
};

const makeStudentModel = ({ creator = { _id: creatorId }, activeStudents = [creator] } = {}) => ({
  findOne(filter) {
    assert.deepEqual(filter, { user: studentUserId, isActive: true });
    return { select: (fields) => {
      assert.equal(fields, '_id');
      return Promise.resolve(creator);
    } };
  },
  find(filter) {
    assert.equal(filter.isActive, true);
    return { select: (fields) => {
      assert.equal(fields, '_id');
      const requestedIds = new Set(filter._id.$in);
      return Promise.resolve(activeStudents.filter(
        (student) => requestedIds.has(student._id) && student.isActive !== false
      ));
    } };
  },
});

class FakeApplication {
  constructor(fields) {
    Object.assign(this, fields);
  }

  async save() {
    return { ...this, id: 'application-id' };
  }
}

const serviceFor = (studentModel = makeStudentModel()) => createApplicationService({
  studentModel,
  applicationModel: FakeApplication,
});

const parseRequest = (request = validRequest) => {
  const result = applicationSubmissionSchema.safeParse(request);
  assert.equal(result.success, true, JSON.stringify(result.error?.issues));
  return result.data;
};

const postApplication = async (baseUrl, token, body = validRequest) => fetch(`${baseUrl}/api/applications`, {
  method: 'POST',
  headers: {
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    'content-type': 'application/json',
  },
  body: JSON.stringify(body),
});

describe('application submission', () => {
  it('rejects missing or blank required event fields', () => {
    const missing = applicationSubmissionSchema.safeParse({});
    assert.equal(missing.success, false);
    for (const field of ['eventName', 'eventType', 'organizer', 'eventLocation', 'purpose']) {
      assert.ok(missing.error.issues.some((issue) => issue.path[0] === field));
    }

    const blank = applicationSubmissionSchema.safeParse({ ...validRequest, eventName: '  ' });
    assert.equal(blank.success, false);
    assert.ok(blank.error.issues.some((issue) => issue.path[0] === 'eventName'));
  });

  it('rejects invalid application types and dates', () => {
    assert.equal(applicationSubmissionSchema.safeParse({ ...validRequest, applicationType: 'GROUP' }).success, false);
    assert.equal(applicationSubmissionSchema.safeParse({ ...validRequest, startDate: 'not-a-date' }).success, false);
    assert.equal(applicationSubmissionSchema.safeParse({ ...validRequest, startDate: null }).success, false);
    assert.equal(applicationSubmissionSchema.safeParse({ ...validRequest, startDate: '2026-02-30' }).success, false);
    assert.equal(applicationSubmissionSchema.safeParse({
      ...validRequest,
      startDate: '2026-12-13',
      endDate: '2026-12-12',
    }).success, false);
  });

  it('rejects invalid and duplicate participant IDs', () => {
    assert.equal(applicationSubmissionSchema.safeParse({
      ...validRequest,
      participants: ['not-a-student-id'],
    }).success, false);
    assert.equal(applicationSubmissionSchema.safeParse({
      ...validRequest,
      participants: [otherStudentId, otherStudentId.toUpperCase()],
    }).success, false);
  });

  it('rejects client supplied creator, status, and approval fields', () => {
    for (const field of ['createdBy', 'status', 'rejectionReason', 'approvedBy']) {
      const result = applicationSubmissionSchema.safeParse({ ...validRequest, [field]: creatorId });
      assert.equal(result.success, false, `${field} must not be client controlled`);
    }
  });

  it('submits an individual application with its creator as the only participant and PENDING_TG status', async () => {
    const service = serviceFor();
    const created = await service({
      userId: studentUserId,
      applicationData: parseRequest(),
    });

    assert.equal(created.createdBy, creatorId);
    assert.deepEqual(created.participants, [creatorId]);
    assert.equal(created.applicationType, 'INDIVIDUAL');
    assert.equal(created.status, 'PENDING_TG');
    assert.equal(created.eventName, 'Hackathon 2026');
  });

  it('rejects additional participants for individual applications', async () => {
    const service = serviceFor();
    await assert.rejects(
      service({
        userId: studentUserId,
        applicationData: parseRequest({ ...validRequest, participants: [otherStudentId] }),
      }),
      (error) => error.status === 400,
    );
  });

  it('includes the creator when creating a team application even if omitted by the client', async () => {
    const service = serviceFor(makeStudentModel({
      activeStudents: [{ _id: creatorId }, { _id: otherStudentId }],
    }));
    const created = await service({
      userId: studentUserId,
      applicationData: parseRequest({
        ...validRequest,
        applicationType: 'TEAM',
        participants: [otherStudentId],
      }),
    });

    assert.equal(created.applicationType, 'TEAM');
    assert.deepEqual(created.participants, [creatorId, otherStudentId]);
    assert.equal(created.status, 'PENDING_TG');
  });

  it('rejects a nonexistent team participant', async () => {
    const service = serviceFor(makeStudentModel({ activeStudents: [{ _id: creatorId }] }));
    await assert.rejects(
      service({
        userId: studentUserId,
        applicationData: parseRequest({
          ...validRequest,
          applicationType: 'TEAM',
          participants: [otherStudentId],
        }),
      }),
      (error) => error.status === 400,
    );
  });

  it('rejects an inactive team participant', async () => {
    const service = serviceFor(makeStudentModel({
      activeStudents: [{ _id: creatorId }, { _id: otherStudentId, isActive: false }],
    }));
    await assert.rejects(
      service({
        userId: studentUserId,
        applicationData: parseRequest({
          ...validRequest,
          applicationType: 'TEAM',
          participants: [otherStudentId],
        }),
      }),
      (error) => error.status === 400,
    );
  });

  it('rejects submission if the creator has no active Student record', async () => {
    const service = serviceFor(makeStudentModel({ creator: null, activeStudents: [] }));
    await assert.rejects(
      service({ userId: studentUserId, applicationData: parseRequest() }),
      (error) => error.status === 403,
    );
  });

  it('protects POST /api/applications and allows an authenticated STUDENT', async (context) => {
    const userRoles = {
      [studentUserId]: 'STUDENT',
      [teacherUserId]: 'SUBJECT_TEACHER',
    };
    const userModel = {
      findById(id) {
        return { select: () => Promise.resolve({
          _id: id,
          name: 'Test User',
          email: 'test@example.test',
          role: userRoles[id],
          status: 'ACTIVE',
        }) };
      },
    };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel,
      verifyToken: (token) => ({ sub: token }),
    });
    const service = serviceFor();
    const controller = createApplicationController(service);
    const router = createApplicationRouter({ authenticationMiddleware, controller });
    const app = express();
    app.use(express.json());
    app.use('/api/applications', router);
    app.use((error, req, res, next) => res.status(error.status || 500).json({
      success: false,
      message: error.message,
      errors: error.errors || [],
    }));

    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const missingAuth = await postApplication(baseUrl, null);
    assert.equal(missingAuth.status, 401);

    const wrongRole = await postApplication(baseUrl, teacherUserId);
    assert.equal(wrongRole.status, 403);

    const allowed = await postApplication(baseUrl, studentUserId);
    assert.equal(allowed.status, 201);
    const response = await allowed.json();
    assert.equal(response.success, true);
    assert.equal(response.data.status, 'PENDING_TG');
    assert.deepEqual(response.data.participants, [creatorId]);

    const invalidRequest = await postApplication(baseUrl, studentUserId, {
      ...validRequest,
      eventName: '  ',
    });
    assert.equal(invalidRequest.status, 400);
    const validationError = await invalidRequest.json();
    assert.equal(validationError.success, false);
    assert.ok(Array.isArray(validationError.errors));
    assert.ok(validationError.errors.some((error) => error.field === 'eventName'));
  });
});

import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { createAuthenticateMiddleware } from '../src/features/auth/authenticate.middleware.js';
import { createStudentRouter } from '../src/features/students/student.routes.js';
import { createStudentSearchController } from '../src/features/students/student-search.controller.js';
import {
  RESULT_LIMIT,
  buildStudentSearchPipeline,
  createStudentSearchService,
} from '../src/features/students/student-search.service.js';
import { studentSearchQuerySchema } from '../src/features/students/student-search.validation.js';

const studentUserId = '100000000000000000000001';
const hodUserId = '100000000000000000000002';
const studentRecordId = '200000000000000000000001';
const classSectionId = '300000000000000000000001';
const departmentId = '400000000000000000000001';

const modelWithCollection = (name) => ({ collection: { name } });

const createModels = ({ activeRequester = { _id: studentRecordId }, results = [] } = {}) => {
  const captured = {};
  const studentModel = {
    findOne(filter) {
      captured.requesterFilter = filter;
      return {
        select(fields) {
          captured.requesterSelect = fields;
          return { lean: () => Promise.resolve(activeRequester) };
        },
      };
    },
    aggregate(pipeline) {
      captured.pipeline = pipeline;
      return Promise.resolve(results);
    },
  };
  return {
    captured,
    models: {
      studentModel,
      userModel: modelWithCollection('users'),
      classSectionModel: modelWithCollection('classsections'),
      departmentModel: modelWithCollection('departments'),
    },
  };
};

describe('Student Search API', () => {
  it('trims a valid query and rejects missing, empty, too-short, or extra query parameters', () => {
    assert.equal(studentSearchQuerySchema.parse({ q: '  Ali  ' }).q, 'Ali');
    for (const query of [{}, { q: '' }, { q: ' a ' }, { q: 'Ali', other: 'value' }]) {
      assert.equal(studentSearchQuerySchema.safeParse(query).success, false);
    }
  });

  it('searches by a partial, case-insensitive name or enrollment number and returns a safe result', async () => {
    const results = [{
      _id: studentRecordId,
      name: 'Alice Student',
      enrollmentNumber: 'ENR-2027-14',
      departmentName: 'Computer Science',
      academicYear: 2,
      section: 'B',
      email: 'private@example.test',
      password: 'must-not-leak',
    }];
    const { captured, models } = createModels({ results });
    const service = createStudentSearchService(models);

    const found = await service({ userId: studentUserId, query: 'lice' });
    assert.deepEqual(captured.requesterFilter, { user: studentUserId, isActive: true });
    assert.equal(captured.requesterSelect, '_id');
    assert.deepEqual(found, [{
      studentId: studentRecordId,
      name: 'Alice Student',
      enrollmentNumber: 'ENR-2027-14',
      departmentName: 'Computer Science',
      academicYear: 2,
      section: 'B',
    }]);
    assert.equal(JSON.stringify(found).includes('private@example.test'), false);
    assert.equal(JSON.stringify(found).includes('must-not-leak'), false);

    const pipeline = captured.pipeline;
    const userCollectionJoin = pipeline.find(({ $lookup }) => $lookup?.from === 'users');
    assert.ok(userCollectionJoin);
    const matchingStage = pipeline.find(({ $match }) => $match?.['user.status']);
    assert.equal(matchingStage.$match['user.status'], 'ACTIVE');
    assert.equal(matchingStage.$match['user.role'], 'STUDENT');
    assert.equal(matchingStage.$match.$or[0]['user.name'].flags, 'i');
    assert.equal(matchingStage.$match.$or[0]['user.name'].source, 'lice');
    assert.equal(matchingStage.$match.$or[1].enrollmentNumber.source, 'lice');
  });

  it('matches a partial enrollment number through the same case-insensitive database filter', async () => {
    const { captured, models } = createModels({ results: [{
      _id: studentRecordId,
      name: 'Alice Student',
      enrollmentNumber: 'ENR-2027-14',
    }] });
    const service = createStudentSearchService(models);
    const result = await service({ userId: studentUserId, query: '2027' });
    assert.equal(result[0].enrollmentNumber, 'ENR-2027-14');
    const filter = captured.pipeline.find(({ $match }) => $match?.['user.status']).$match;
    assert.equal(filter.$or[1].enrollmentNumber.source, '2027');
    assert.equal(filter.$or[1].enrollmentNumber.flags, 'i');
  });

  it('escapes regex metacharacters in search input', () => {
    const pipeline = buildStudentSearchPipeline('A.*(B)', {
      userModel: modelWithCollection('users'),
      classSectionModel: modelWithCollection('classsections'),
      departmentModel: modelWithCollection('departments'),
    });
    const matchingStage = pipeline.find(({ $match }) => $match?.['user.status']);
    assert.equal(matchingStage.$match.$or[0]['user.name'].source, 'A\\.\\*\\(B\\)');
  });

  it('limits database results to ten and filters inactive students and users before results are returned', () => {
    const { models } = createModels();
    const pipeline = buildStudentSearchPipeline('Ari', {
      userModel: models.userModel,
      classSectionModel: models.classSectionModel,
      departmentModel: models.departmentModel,
    });
    assert.equal(RESULT_LIMIT, 10);
    assert.deepEqual(pipeline[0], { $match: { isActive: true } });
    assert.equal(pipeline.find(({ $match }) => $match?.['user.status']).$match['user.status'], 'ACTIVE');
    assert.ok(pipeline.some(({ $limit }) => $limit === 10));
    assert.deepEqual(pipeline.at(-1).$project, {
      _id: 1,
      name: 1,
      enrollmentNumber: 1,
      departmentName: '$classSection.departmentName',
      academicYear: '$classSection.year',
      section: '$classSection.section',
    });
  });

  it('requires the requesting account to have an active Student record', async () => {
    const { models, captured } = createModels({ activeRequester: null });
    const service = createStudentSearchService(models);
    await assert.rejects(
      service({ userId: studentUserId, query: 'Alice' }),
      (error) => error.status === 403 && error.errors.length === 0,
    );
    assert.equal(captured.pipeline, undefined);
  });

  it('requires authentication and permits only STUDENT role accounts', async (context) => {
    const roles = { [studentUserId]: 'STUDENT', [hodUserId]: 'HOD' };
    const authenticationMiddleware = createAuthenticateMiddleware({
      userModel: {
        findById: (id) => ({ select: () => Promise.resolve({ _id: id, name: 'Account', role: roles[id], status: 'ACTIVE' }) }),
      },
      verifyToken: (token) => ({ sub: token }),
    });
    const service = async ({ userId, query }) => [{
      studentId: studentRecordId,
      name: 'Alice Student',
      enrollmentNumber: 'ENR-14',
      departmentName: 'Computer Science',
      academicYear: 2,
      section: 'B',
      queryUsed: query,
      userIdUsed: userId,
    }];
    const app = express();
    app.use('/api/students', createStudentRouter({
      authenticationMiddleware,
      searchController: createStudentSearchController(service),
    }));
    app.use((error, req, res, next) => res.status(error.status || 500).json({
      success: false,
      message: error.message,
      errors: Array.isArray(error.errors) ? error.errors : [],
    }));

    const server = createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    const url = `http://127.0.0.1:${server.address().port}/api/students/search`;
    const request = (token, query = '  Alice  ') => fetch(`${url}?q=${encodeURIComponent(query)}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

    assert.equal((await fetch(url)).status, 401);
    assert.equal((await request(studentUserId, 'a')).status, 400);
    assert.equal((await request(null)).status, 401);
    assert.equal((await request(hodUserId)).status, 403);
    const allowed = await request(studentUserId);
    assert.equal(allowed.status, 200);
    const response = await allowed.json();
    assert.equal(response.success, true);
    assert.deepEqual(response.data.students, [{
      studentId: studentRecordId,
      name: 'Alice Student',
      enrollmentNumber: 'ENR-14',
      departmentName: 'Computer Science',
      academicYear: 2,
      section: 'B',
      queryUsed: 'Alice',
      userIdUsed: studentUserId,
    }]);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSubjectTeacherNotificationService } from '../src/features/subject-teacher/notification-creation.service.js';

const departmentId = '100000000000000000000001';
const otherDepartmentId = '100000000000000000000002';
const sectionId = '200000000000000000000001';
const creatorId = '300000000000000000000001';
const teacherA = '400000000000000000000001';
const teacherB = '400000000000000000000002';
const inactiveTeacher = '400000000000000000000003';
const subjectA = '500000000000000000000001';
const subjectB = '500000000000000000000002';
const otherSubject = '500000000000000000000003';
const applicationId = '600000000000000000000001';

const chain = (result) => ({
  select() { return this; },
  lean() { return Promise.resolve(result); },
});

const fixture = () => {
  const captured = { updates: [] };
  const service = createSubjectTeacherNotificationService({
    studentModel: {
      findOne(filter) {
        captured.creatorFilter = filter;
        return chain({ _id: creatorId, classSection: sectionId, isActive: true });
      },
    },
    classSectionModel: {
      findOne(filter) {
        captured.sectionFilter = filter;
        return chain({ _id: sectionId, department: departmentId, isActive: true });
      },
    },
    assignmentModel: {
      find(filter) {
        captured.assignmentFilter = filter;
        return chain([
          { subject: subjectA, teacher: teacherA },
          { subject: subjectB, teacher: teacherA },
          { subject: subjectB, teacher: teacherB },
          { subject: otherSubject, teacher: teacherB },
          { subject: subjectA, teacher: inactiveTeacher },
        ]);
      },
    },
    subjectModel: {
      find(filter) {
        captured.subjectFilter = filter;
        return chain([
          { _id: subjectA, department: departmentId },
          { _id: subjectB, department: departmentId },
          { _id: otherSubject, department: otherDepartmentId },
        ]);
      },
    },
    userModel: {
      find(filter) {
        captured.userFilter = filter;
        return chain([{ _id: teacherA }, { _id: teacherB }]);
      },
    },
    notificationModel: {
      updateOne(filter, update, options) {
        captured.updates.push({ filter, update, options });
        return Promise.resolve({ acknowledged: true, upsertedCount: 1 });
      },
    },
  });
  return { captured, service };
};

describe('subject teacher notification creation after HOD approval', () => {
  it('notifies only active subject teachers assigned to active subjects in the creator department and section', async () => {
    const { captured, service } = fixture();
    const count = await service({ applicationId, creatorStudentId: creatorId, departmentId });
    assert.equal(count, 2);
    assert.deepEqual(captured.creatorFilter, { _id: creatorId, isActive: true });
    assert.deepEqual(captured.sectionFilter, { _id: sectionId, department: departmentId, isActive: true });
    assert.deepEqual(captured.assignmentFilter, { classSection: sectionId, isActive: true });
    assert.deepEqual(captured.subjectFilter, { _id: { $in: [subjectA, subjectB, otherSubject] }, department: departmentId, isActive: true });
    assert.deepEqual(captured.userFilter, {
      _id: { $in: [teacherA, teacherB, inactiveTeacher] },
      role: 'SUBJECT_TEACHER',
      status: 'ACTIVE',
    });
    assert.deepEqual(captured.updates.map(({ filter }) => filter.recipient), [teacherA, teacherB]);
    assert.equal(captured.updates[0].update.$addToSet.subjects.$each.length, 2);
    assert.deepEqual(captured.updates[1].update.$addToSet.subjects.$each, [subjectB]);
    assert.ok(captured.updates.every(({ options }) => options.upsert && options.runValidators));
  });

  it('uses recipient/application upserts so repeating notification creation does not duplicate records', async () => {
    const { captured, service } = fixture();
    await service({ applicationId, creatorStudentId: creatorId, departmentId });
    await service({ applicationId, creatorStudentId: creatorId, departmentId });
    assert.equal(captured.updates.length, 4);
    assert.ok(captured.updates.every(({ filter }) => filter.application === applicationId));
    assert.ok(captured.updates.every(({ options }) => options.upsert));
  });

  it('does not notify when the creator is inactive or no relevant assignment exists', async () => {
    const inactiveCreatorService = createSubjectTeacherNotificationService({
      studentModel: { findOne: () => chain(null) },
      classSectionModel: { findOne: () => { throw new Error('must not resolve inactive creator section'); } },
    });
    assert.equal(await inactiveCreatorService({ applicationId, creatorStudentId: creatorId, departmentId }), 0);

    const noAssignmentsService = createSubjectTeacherNotificationService({
      studentModel: { findOne: () => chain({ classSection: sectionId }) },
      classSectionModel: { findOne: () => chain({ _id: sectionId }) },
      assignmentModel: { find: () => chain([]) },
    });
    assert.equal(await noAssignmentsService({ applicationId, creatorStudentId: creatorId, departmentId }), 0);
  });
});

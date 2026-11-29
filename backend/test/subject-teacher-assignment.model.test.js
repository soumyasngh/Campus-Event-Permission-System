import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import SubjectTeacherAssignment from '../src/models/subject-teacher-assignment.model.js';

const validAssignment = {
  subject: '507f1f77bcf86cd799439011',
  classSection: '507f191e810c19729de860ea',
  teacher: '507f1f77bcf86cd799439012',
};

describe('SubjectTeacherAssignment model', () => {
  it('validates a valid assignment without connecting to MongoDB', async () => {
    const assignment = new SubjectTeacherAssignment(validAssignment);
    await assert.doesNotReject(assignment.validate());
  });

  it('requires subject, classSection, and teacher', async () => {
    const assignment = new SubjectTeacherAssignment({});
    await assert.rejects(assignment.validate(), (error) => {
      assert.ok(error.errors.subject);
      assert.ok(error.errors.classSection);
      assert.ok(error.errors.teacher);
      return true;
    });
  });

  it('references subject to Subject documents', () => {
    const subjectPath = SubjectTeacherAssignment.schema.path('subject');
    assert.equal(subjectPath.instance, 'ObjectId');
    assert.equal(subjectPath.options.ref, 'Subject');
    assert.equal(subjectPath.isRequired, true);
  });

  it('references classSection to ClassSection documents', () => {
    const classSectionPath = SubjectTeacherAssignment.schema.path('classSection');
    assert.equal(classSectionPath.instance, 'ObjectId');
    assert.equal(classSectionPath.options.ref, 'ClassSection');
    assert.equal(classSectionPath.isRequired, true);
  });

  it('references teacher to User documents', () => {
    const teacherPath = SubjectTeacherAssignment.schema.path('teacher');
    assert.equal(teacherPath.instance, 'ObjectId');
    assert.equal(teacherPath.options.ref, 'User');
    assert.equal(teacherPath.isRequired, true);
  });

  it('defaults isActive to true', () => {
    const assignment = new SubjectTeacherAssignment(validAssignment);
    assert.equal(assignment.isActive, true);
  });

  it('defines a unique compound index for subject and classSection', () => {
    const assignmentIndex = SubjectTeacherAssignment.schema.indexes().find(([fields]) => (
      fields.subject === 1 && fields.classSection === 1
    ));
    assert.ok(assignmentIndex, 'subject/classSection index should exist');
    assert.equal(assignmentIndex[1].unique, true);
  });

  it('indexes active assignments by teacher and class section for workflow lookups', () => {
    const indexes = SubjectTeacherAssignment.schema.indexes().map(([fields]) => fields);
    assert.ok(indexes.some((fields) => fields.teacher === 1 && fields.isActive === 1));
    assert.ok(indexes.some((fields) => fields.classSection === 1 && fields.isActive === 1));
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(SubjectTeacherAssignment.schema.options.timestamps, true);
    assert.equal(SubjectTeacherAssignment.schema.path('createdAt').instance, 'Date');
    assert.equal(SubjectTeacherAssignment.schema.path('updatedAt').instance, 'Date');
  });
});

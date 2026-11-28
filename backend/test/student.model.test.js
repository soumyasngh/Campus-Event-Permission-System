import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Student from '../src/models/student.model.js';

const validStudent = {
  user: '507f1f77bcf86cd799439011',
  enrollmentNumber: '  ENR-2026-001  ',
  classSection: '507f191e810c19729de860ea',
};

describe('Student model', () => {
  it('validates a valid student document without connecting to MongoDB', async () => {
    const student = new Student(validStudent);
    await assert.doesNotReject(student.validate());
  });

  it('requires user, enrollmentNumber, and classSection', async () => {
    const student = new Student({});
    await assert.rejects(student.validate(), (error) => {
      assert.ok(error.errors.user);
      assert.ok(error.errors.enrollmentNumber);
      assert.ok(error.errors.classSection);
      return true;
    });

    const blankEnrollmentNumber = new Student({ ...validStudent, enrollmentNumber: '   ' });
    await assert.rejects(
      blankEnrollmentNumber.validate(),
      (error) => Boolean(error.errors.enrollmentNumber),
    );
  });

  it('trims the enrollment number', () => {
    const student = new Student(validStudent);
    assert.equal(student.enrollmentNumber, 'ENR-2026-001');
  });

  it('defines a unique index for enrollmentNumber', () => {
    const enrollmentIndex = Student.schema.indexes().find(([fields]) => fields.enrollmentNumber === 1);
    assert.ok(enrollmentIndex, 'enrollmentNumber index should exist');
    assert.equal(enrollmentIndex[1].unique, true);
  });

  it('defines a unique index for user', () => {
    const userIndex = Student.schema.indexes().find(([fields]) => fields.user === 1);
    assert.ok(userIndex, 'user index should exist');
    assert.equal(userIndex[1].unique, true);
  });

  it('references classSection to ClassSection documents', () => {
    const classSectionPath = Student.schema.path('classSection');
    assert.equal(classSectionPath.instance, 'ObjectId');
    assert.equal(classSectionPath.options.ref, 'ClassSection');
    assert.equal(classSectionPath.isRequired, true);
  });

  it('references user to User documents', () => {
    const userPath = Student.schema.path('user');
    assert.equal(userPath.instance, 'ObjectId');
    assert.equal(userPath.options.ref, 'User');
    assert.equal(userPath.isRequired, true);
  });

  it('defaults isActive to true', () => {
    const student = new Student(validStudent);
    assert.equal(student.isActive, true);
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(Student.schema.options.timestamps, true);
    assert.equal(Student.schema.path('createdAt').instance, 'Date');
    assert.equal(Student.schema.path('updatedAt').instance, 'Date');
  });
});

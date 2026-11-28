import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Subject from '../src/models/subject.model.js';

const validSubject = {
  department: '507f1f77bcf86cd799439011',
  name: 'Data Structures',
  code: 'CS301',
};

describe('Subject model', () => {
  it('validates a valid subject without connecting to MongoDB', async () => {
    const subject = new Subject(validSubject);
    await assert.doesNotReject(subject.validate());
  });

  it('requires department, name, and code', async () => {
    const subject = new Subject({});
    await assert.rejects(subject.validate(), (error) => {
      assert.ok(error.errors.department);
      assert.ok(error.errors.name);
      assert.ok(error.errors.code);
      return true;
    });

    const blankName = new Subject({ ...validSubject, name: '   ' });
    await assert.rejects(blankName.validate(), (error) => Boolean(error.errors.name));
    const blankCode = new Subject({ ...validSubject, code: '   ' });
    await assert.rejects(blankCode.validate(), (error) => Boolean(error.errors.code));
  });

  it('trims subject name and code', () => {
    const subject = new Subject({
      ...validSubject,
      name: '  Operating Systems  ',
      code: '  cs302  ',
    });

    assert.equal(subject.name, 'Operating Systems');
    assert.equal(subject.code, 'CS302');
  });

  it('normalizes subject code to uppercase', () => {
    const subject = new Subject({ ...validSubject, code: 'ec301' });
    assert.equal(subject.code, 'EC301');
  });

  it('defaults isActive to true', () => {
    const subject = new Subject(validSubject);
    assert.equal(subject.isActive, true);
  });

  it('references department to Department documents', () => {
    const departmentPath = Subject.schema.path('department');
    assert.equal(departmentPath.instance, 'ObjectId');
    assert.equal(departmentPath.options.ref, 'Department');
    assert.equal(departmentPath.isRequired, true);
  });

  it('defines a unique compound index for department and code', () => {
    const subjectIndex = Subject.schema.indexes().find(([fields]) => (
      fields.department === 1 && fields.code === 1
    ));
    assert.ok(subjectIndex, 'department/code index should exist');
    assert.equal(subjectIndex[1].unique, true);
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(Subject.schema.options.timestamps, true);
    assert.equal(Subject.schema.path('createdAt').instance, 'Date');
    assert.equal(Subject.schema.path('updatedAt').instance, 'Date');
  });
});

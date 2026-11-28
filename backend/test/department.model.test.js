import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Department from '../src/models/department.model.js';

const validDepartment = {
  name: 'Computer Science',
  code: 'CSE',
  hod: '507f1f77bcf86cd799439011',
};

describe('Department model', () => {
  it('validates a valid department without connecting to MongoDB', async () => {
    const department = new Department(validDepartment);
    await assert.doesNotReject(department.validate());
  });

  it('requires name, code, and HOD', async () => {
    const department = new Department({});
    await assert.rejects(department.validate(), (error) => {
      assert.ok(error.errors.name);
      assert.ok(error.errors.code);
      assert.ok(error.errors.hod);
      return true;
    });

    const blankName = new Department({ ...validDepartment, name: '   ' });
    await assert.rejects(blankName.validate(), (error) => Boolean(error.errors.name));
    const blankCode = new Department({ ...validDepartment, code: '   ' });
    await assert.rejects(blankCode.validate(), (error) => Boolean(error.errors.code));
  });

  it('trims the name and trims and uppercases the department code', () => {
    const department = new Department({
      ...validDepartment,
      name: '  Mechanical Engineering  ',
      code: '  me  ',
    });

    assert.equal(department.name, 'Mechanical Engineering');
    assert.equal(department.code, 'ME');
  });

  it('defines a unique index for department code', () => {
    const codeIndex = Department.schema.indexes().find(([fields]) => fields.code === 1);
    assert.ok(codeIndex, 'code index should exist');
    assert.equal(codeIndex[1].unique, true);
  });

  it('defaults isActive to true', () => {
    const department = new Department(validDepartment);
    assert.equal(department.isActive, true);
  });

  it('references the HOD field to User documents', () => {
    const hodPath = Department.schema.path('hod');
    assert.equal(hodPath.instance, 'ObjectId');
    assert.equal(hodPath.options.ref, 'User');
    assert.equal(hodPath.isRequired, true);
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(Department.schema.options.timestamps, true);
    assert.equal(Department.schema.path('createdAt').instance, 'Date');
    assert.equal(Department.schema.path('updatedAt').instance, 'Date');
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Faculty from '../src/models/faculty.model.js';

describe('Faculty model', () => {
  it('validates department faculty records without connecting to MongoDB', async () => {
    const faculty = new Faculty({
      user: '507f1f77bcf86cd799439011',
      department: '507f1f77bcf86cd799439012',
    });
    await assert.doesNotReject(faculty.validate());
  });

  it('requires User and Department references', async () => {
    const faculty = new Faculty({});
    await assert.rejects(faculty.validate(), (error) => {
      assert.ok(error.errors.user);
      assert.ok(error.errors.department);
      return true;
    });
  });

  it('defines the expected references, unique User association, active default, and timestamps', () => {
    const userPath = Faculty.schema.path('user');
    assert.equal(userPath.options.ref, 'User');
    assert.equal(userPath.options.unique, true);
    assert.equal(Faculty.schema.path('department').options.ref, 'Department');
    assert.equal(Faculty.schema.path('isActive').defaultValue, true);
    assert.equal(Faculty.schema.options.timestamps, true);
  });
});

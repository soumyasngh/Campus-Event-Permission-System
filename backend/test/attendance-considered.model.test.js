import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import AttendanceConsidered from '../src/models/attendance-considered.model.js';

describe('Attendance Considered model', () => {
  it('validates an attendance record without connecting to MongoDB', async () => {
    const record = new AttendanceConsidered({
      application: new mongoose.Types.ObjectId(),
      subjectTeacher: new mongoose.Types.ObjectId(),
    });
    await assert.doesNotReject(record.validate());
    assert.ok(record.consideredAt instanceof Date);
  });

  it('requires application and subject teacher references', async () => {
    const record = new AttendanceConsidered({});
    const error = await record.validate().catch((validationError) => validationError);
    assert.ok(error.errors.application);
    assert.ok(error.errors.subjectTeacher);
  });

  it('prevents duplicate attendance records per application and teacher', () => {
    const indexes = AttendanceConsidered.schema.indexes();
    assert.ok(indexes.some(([keys, options]) => (
      keys.application === 1 && keys.subjectTeacher === 1 && options.unique === true
    )));
  });
});

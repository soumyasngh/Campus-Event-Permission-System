import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ClassSection from '../src/models/class-section.model.js';

const validClassSection = {
  department: '507f1f77bcf86cd799439011',
  year: 3,
  section: 'A',
  teacherGuardian: '507f191e810c19729de860ea',
};

describe('ClassSection model', () => {
  it('validates a valid class/section without connecting to MongoDB', async () => {
    const classSection = new ClassSection(validClassSection);
    await assert.doesNotReject(classSection.validate());
  });

  it('requires department, year, section, and teacher guardian', async () => {
    const classSection = new ClassSection({});
    await assert.rejects(classSection.validate(), (error) => {
      assert.ok(error.errors.department);
      assert.ok(error.errors.year);
      assert.ok(error.errors.section);
      assert.ok(error.errors.teacherGuardian);
      return true;
    });

    const blankSection = new ClassSection({ ...validClassSection, section: '  ' });
    await assert.rejects(blankSection.validate(), (error) => Boolean(error.errors.section));
  });

  it('accepts each academic year from 1 through 4 and rejects other values', async () => {
    for (const year of [1, 2, 3, 4]) {
      const classSection = new ClassSection({ ...validClassSection, year });
      await assert.doesNotReject(classSection.validate(), `year ${year} should be valid`);
    }

    for (const year of [0, 5, 2.5]) {
      const classSection = new ClassSection({ ...validClassSection, year });
      await assert.rejects(classSection.validate(), `year ${year} should be invalid`);
    }
  });

  it('trims and uppercases the section', () => {
    const classSection = new ClassSection({ ...validClassSection, section: '  b  ' });
    assert.equal(classSection.section, 'B');
  });

  it('defaults isActive to true', () => {
    const classSection = new ClassSection(validClassSection);
    assert.equal(classSection.isActive, true);
  });

  it('references the department field to Department documents', () => {
    const departmentPath = ClassSection.schema.path('department');
    assert.equal(departmentPath.instance, 'ObjectId');
    assert.equal(departmentPath.options.ref, 'Department');
    assert.equal(departmentPath.isRequired, true);
  });

  it('references the teacherGuardian field to User documents', () => {
    const teacherGuardianPath = ClassSection.schema.path('teacherGuardian');
    assert.equal(teacherGuardianPath.instance, 'ObjectId');
    assert.equal(teacherGuardianPath.options.ref, 'User');
    assert.equal(teacherGuardianPath.isRequired, true);
  });

  it('defines a unique compound index for department, year, and section', () => {
    const classIndex = ClassSection.schema.indexes().find(([fields]) => (
      fields.department === 1 && fields.year === 1 && fields.section === 1
    ));
    assert.ok(classIndex, 'department/year/section index should exist');
    assert.equal(classIndex[1].unique, true);
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(ClassSection.schema.options.timestamps, true);
    assert.equal(ClassSection.schema.path('createdAt').instance, 'Date');
    assert.equal(ClassSection.schema.path('updatedAt').instance, 'Date');
  });
});

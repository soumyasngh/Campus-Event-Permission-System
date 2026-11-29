import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Application, {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
} from '../src/models/application.model.js';

const validApplication = {
  createdBy: '507f1f77bcf86cd799439011',
  applicationType: 'INDIVIDUAL',
  participants: ['507f1f77bcf86cd799439011'],
  eventName: 'Campus Hackathon',
  eventType: 'Competition',
  organizer: 'Computer Science Department',
  eventLocation: 'Main Auditorium',
  startDate: new Date('2027-02-10T09:00:00.000Z'),
  endDate: new Date('2027-02-10T17:00:00.000Z'),
  purpose: 'Participate in a student innovation challenge.',
};

describe('Application model', () => {
  it('validates a valid individual application without connecting to MongoDB', async () => {
    const application = new Application(validApplication);
    await assert.doesNotReject(application.validate());
  });

  it('validates a valid team application', async () => {
    const application = new Application({
      ...validApplication,
      applicationType: 'TEAM',
      participants: [
        '507f1f77bcf86cd799439011',
        '507f1f77bcf86cd799439012',
      ],
    });
    await assert.doesNotReject(application.validate());
  });

  it('requires creator and application type for every application', async () => {
    const application = new Application({});
    await assert.rejects(application.validate(), (error) => {
      for (const field of ['createdBy', 'applicationType']) {
        assert.ok(error.errors[field], `${field} should be required`);
      }
      return true;
    });
  });

  it('allows an incomplete DRAFT but requires full details once submitted', async () => {
    const draft = new Application({
      createdBy: validApplication.createdBy,
      applicationType: 'INDIVIDUAL',
      status: 'DRAFT',
      eventName: 'Saved for later',
    });
    await assert.doesNotReject(draft.validate());

    const submitted = new Application({
      createdBy: validApplication.createdBy,
      applicationType: 'INDIVIDUAL',
      status: 'PENDING_TG',
    });
    await assert.rejects(submitted.validate(), (error) => {
      for (const field of ['eventName', 'eventType', 'organizer', 'eventLocation', 'startDate', 'endDate', 'purpose']) {
        assert.ok(error.errors[field], `${field} should be required after submission`);
      }
      return true;
    });
  });

  it('accepts only INDIVIDUAL and TEAM application types', async () => {
    assert.deepEqual(APPLICATION_TYPES, ['INDIVIDUAL', 'TEAM']);
    const application = new Application({ ...validApplication, applicationType: 'GROUP' });
    await assert.rejects(application.validate(), (error) => Boolean(error.errors.applicationType));
  });

  it('accepts only the finalized application statuses', async () => {
    assert.deepEqual(APPLICATION_STATUSES, [
      'DRAFT',
      'PENDING_TG',
      'PENDING_HOD',
      'APPROVED',
      'REJECTED',
    ]);

    const application = new Application({ ...validApplication, status: 'WITHDRAWN' });
    await assert.rejects(application.validate(), (error) => Boolean(error.errors.status));
  });

  it('defaults status to DRAFT', () => {
    const application = new Application(validApplication);
    assert.equal(application.status, 'DRAFT');
  });

  it('references createdBy to Student documents', () => {
    const createdByPath = Application.schema.path('createdBy');
    assert.equal(createdByPath.instance, 'ObjectId');
    assert.equal(createdByPath.options.ref, 'Student');
    assert.equal(createdByPath.isRequired, true);
  });

  it('references each participant to Student documents', () => {
    const participantsPath = Application.schema.path('participants');
    assert.equal(participantsPath.instance, 'Array');
    assert.equal(participantsPath.embeddedSchemaType.instance, 'ObjectId');
    assert.equal(participantsPath.embeddedSchemaType.options.ref, 'Student');
  });

  it('rejects an end date before the start date', async () => {
    const application = new Application({
      ...validApplication,
      startDate: new Date('2027-02-11T09:00:00.000Z'),
      endDate: new Date('2027-02-10T17:00:00.000Z'),
    });
    await assert.rejects(application.validate(), (error) => Boolean(error.errors.endDate));
  });

  it('allows an end date equal to or after the start date', async () => {
    const equalDates = new Application({
      ...validApplication,
      endDate: validApplication.startDate,
    });
    await assert.doesNotReject(equalDates.validate());
  });

  it('stores a trimmed rejection reason when supplied', () => {
    const application = new Application({ ...validApplication, rejectionReason: '  Schedule conflict  ' });
    assert.equal(application.rejectionReason, 'Schedule conflict');
  });

  it('enables createdAt and updatedAt timestamps', () => {
    assert.equal(Application.schema.options.timestamps, true);
    assert.equal(Application.schema.path('createdAt').instance, 'Date');
    assert.equal(Application.schema.path('updatedAt').instance, 'Date');
  });
});

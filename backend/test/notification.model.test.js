import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import Notification from '../src/models/notification.model.js';

describe('Notification model', () => {
  it('validates an application approval notification without a database connection', async () => {
    const notification = new Notification({
      recipient: new mongoose.Types.ObjectId(),
      application: new mongoose.Types.ObjectId(),
      subjects: [new mongoose.Types.ObjectId()],
      type: 'APPLICATION_APPROVED',
    });
    await assert.doesNotReject(notification.validate());
  });

  it('requires recipient and application and rejects unsupported types', async () => {
    const missing = new Notification({});
    const error = await missing.validate().catch((validationError) => validationError);
    assert.ok(error.errors.recipient);
    assert.ok(error.errors.application);
    const invalid = new Notification({
      recipient: new mongoose.Types.ObjectId(),
      application: new mongoose.Types.ObjectId(),
      type: 'EMAIL',
    });
    await assert.rejects(invalid.validate());
  });

  it('prevents duplicate notifications per recipient and application', () => {
    const indexes = Notification.schema.indexes();
    assert.ok(indexes.some(([keys, options]) => (
      keys.recipient === 1 && keys.application === 1 && options.unique === true
    )));
  });
});

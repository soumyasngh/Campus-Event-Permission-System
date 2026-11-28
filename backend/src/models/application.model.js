import mongoose from 'mongoose';

const APPLICATION_TYPES = ['INDIVIDUAL', 'TEAM'];
const APPLICATION_STATUSES = [
  'DRAFT',
  'PENDING_TG',
  'PENDING_HOD',
  'APPROVED',
  'REJECTED',
];

const applicationSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    applicationType: {
      type: String,
      enum: APPLICATION_TYPES,
      required: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
      },
    ],
    eventName: {
      type: String,
      required: true,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    organizer: {
      type: String,
      required: true,
      trim: true,
    },
    eventLocation: {
      type: String,
      required: true,
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
      validate: {
        validator(endDate) {
          return !this.startDate || endDate >= this.startDate;
        },
        message: 'End date must not precede start date.',
      },
    },
    description: {
      type: String,
      trim: true,
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'DRAFT',
      required: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

const Application = mongoose.model('Application', applicationSchema);

export { APPLICATION_STATUSES, APPLICATION_TYPES };
export default Application;

import mongoose from 'mongoose';

const APPLICATION_TYPES = ['INDIVIDUAL', 'TEAM'];
const APPLICATION_STATUSES = [
  'DRAFT',
  'PENDING_TG',
  'PENDING_HOD',
  'APPROVED',
  'REJECTED',
];
const requiredUnlessDraft = function requiredUnlessDraft() {
  const status = typeof this.get === 'function' ? this.get('status') : this.status;
  return status !== 'DRAFT';
};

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
      required: requiredUnlessDraft,
      trim: true,
    },
    eventType: {
      type: String,
      required: requiredUnlessDraft,
      trim: true,
    },
    organizer: {
      type: String,
      required: requiredUnlessDraft,
      trim: true,
    },
    eventLocation: {
      type: String,
      required: requiredUnlessDraft,
      trim: true,
    },
    startDate: {
      type: Date,
      required: requiredUnlessDraft,
    },
    endDate: {
      type: Date,
      required: requiredUnlessDraft,
      validate: {
        validator(endDate) {
          return !this.startDate || !endDate || endDate >= this.startDate;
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
      required: requiredUnlessDraft,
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

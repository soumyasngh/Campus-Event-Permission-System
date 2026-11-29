import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
    },
    subjects: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
    }],
    type: {
      type: String,
      enum: ['APPLICATION_APPROVED'],
      required: true,
      default: 'APPLICATION_APPROVED',
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, application: 1 }, { unique: true });
notificationSchema.index({ recipient: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;

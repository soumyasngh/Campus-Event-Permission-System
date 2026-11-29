import mongoose from 'mongoose';

const attendanceConsideredSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
    },
    subjectTeacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    consideredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true }
);

attendanceConsideredSchema.index(
  { application: 1, subjectTeacher: 1 },
  { unique: true }
);

const AttendanceConsidered = mongoose.model('AttendanceConsidered', attendanceConsideredSchema);

export default AttendanceConsidered;

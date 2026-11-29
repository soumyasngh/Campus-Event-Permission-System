import mongoose from 'mongoose';

const subjectTeacherAssignmentSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    classSection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSection',
      required: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

subjectTeacherAssignmentSchema.index(
  { subject: 1, classSection: 1 },
  { unique: true }
);
subjectTeacherAssignmentSchema.index({ teacher: 1, isActive: 1 });
subjectTeacherAssignmentSchema.index({ classSection: 1, isActive: 1 });

const SubjectTeacherAssignment = mongoose.model(
  'SubjectTeacherAssignment',
  subjectTeacherAssignmentSchema
);

export default SubjectTeacherAssignment;

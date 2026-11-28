import mongoose from 'mongoose';

const classSectionSchema = new mongoose.Schema(
  {
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    year: {
      type: Number,
      required: true,
      enum: [1, 2, 3, 4],
    },
    section: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    teacherGuardian: {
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

classSectionSchema.index(
  { department: 1, year: 1, section: 1 },
  { unique: true }
);

const ClassSection = mongoose.model('ClassSection', classSectionSchema);

export default ClassSection;

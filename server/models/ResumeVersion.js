import mongoose from 'mongoose';

const resumeVersionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      default: 'Version',
    },
    userData: {
      type: Object, // The structured JSON format (personal, education, etc.)
      required: true,
    },
    latex: {
      type: String,
    },
    targetCompany: {
      type: String,
    },
    score: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

resumeVersionSchema.index({ user: 1, createdAt: -1 });

const ResumeVersion = mongoose.model('ResumeVersion', resumeVersionSchema);
export default ResumeVersion;

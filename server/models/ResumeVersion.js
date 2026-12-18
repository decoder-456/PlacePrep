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
      trim: true,
      maxlength: 200,
      default: 'Resume Snapshot',
    },
    userData: {
      type: Object, // Structured JSON (personal, education, experience, projects, skills, etc.)
      required: true,
    },
    latex: {
      type: String,
      default: '',
    },
    targetCompany: {
      type: String,
      trim: true,
      default: '',
    },
    templateId: {
      type: String,
      default: 'classic',
    },
    jobDescription: {
      type: String,
      default: '',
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

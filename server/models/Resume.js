import mongoose from 'mongoose';

const resumeItemSchema = new mongoose.Schema(
  {
    fields: {
      type: Map,
      of: String,
    },
  },
  { _id: true }
);

const resumeSectionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'custom'],
      required: true,
    },
    order: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    items: [resumeItemSchema],
  },
  { _id: true }
);

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Resume title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
      default: 'My Resume',
    },
    version: {
      type: Number,
      default: 1,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    sections: [resumeSectionSchema],
    templateId: {
      type: String,
      enum: ['classic', 'modern', 'ats'],
      default: 'ats',
    },
    targetCompany: {
      type: String,
      trim: true,
      default: '',
    },
    targetRole: {
      type: String,
      trim: true,
      default: '',
    },
    atsScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    aiSuggestions: [{ type: String }],
    missingKeywords: [{ type: String }],
    lastAnalyzedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// Ensure only one default resume per user
resumeSchema.pre('save', async function (next) {
  if (this.isDefault && this.isModified('isDefault')) {
    await this.constructor.updateMany(
      { user: this.user, _id: { $ne: this._id } },
      { $set: { isDefault: false } }
    );
  }
  next();
});

resumeSchema.index({ user: 1 });
resumeSchema.index({ user: 1, isDefault: 1 });

const Resume = mongoose.model('Resume', resumeSchema);
export default Resume;

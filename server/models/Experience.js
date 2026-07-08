import mongoose from 'mongoose';

const roundSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['online', 'coding', 'technical', 'hr', 'managerial'],
      required: true,
    },
    questions: [{ type: String, trim: true }],
    tips: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 2000, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const experienceSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [200, 'Company name too long'],
    },
    companyLogo: { type: String, default: '' },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [200, 'Role name too long'],
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: [2000, 'Invalid year'],
      max: [2035, 'Invalid year'],
    },
    rounds: [roundSchema],
    cgpaAtPlacement: {
      type: Number,
      min: 0,
      max: 10,
    },
    packageOffered: {
      type: Number, // LPA
      min: 0,
    },
    prepDuration: {
      type: String, // e.g., "3 months", "6 months"
      trim: true,
    },
    resourcesUsed: [{ type: String, trim: true }],
    generalTips: {
      type: String,
      maxlength: [5000, 'General tips cannot exceed 5000 characters'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    tags: [{ type: String, trim: true, lowercase: true }],
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    isAnonymous: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
    isVerified: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

experienceSchema.virtual('upvoteCount').get(function () {
  return this.upvotes.length;
});

experienceSchema.virtual('commentCount').get(function () {
  return this.comments.length;
});

experienceSchema.index({ company: 1 });
experienceSchema.index({ year: -1 });
experienceSchema.index({ tags: 1 });
experienceSchema.index({ author: 1 });
experienceSchema.index({ createdAt: -1 });
experienceSchema.index({ company: 1, year: -1 });
experienceSchema.index({ '$**': 'text' }); // Full-text search

const Experience = mongoose.model('Experience', experienceSchema);
export default Experience;

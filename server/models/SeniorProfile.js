import mongoose from 'mongoose';

const seniorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    company: {
      type: String,
      default: 'Unknown',
      trim: true,
      maxlength: [200, 'Company name cannot exceed 200 characters'],
    },
    role: {
      type: String,
      default: 'Unknown',
      trim: true,
      maxlength: [200, 'Role cannot exceed 200 characters'],
    },
    offerType: {
      type: String,
      enum: ['intern', 'fte', 'ppo', 'unknown'],
      default: 'unknown',
    },
    package: {
      type: Number, // In LPA
      min: [0, 'Package cannot be negative'],
    },
    joiningYear: {
      type: Number,
      min: [2000, 'Invalid joining year'],
      max: [2035, 'Invalid joining year'],
    },

    linkedinUrl: {
      type: String,
      trim: true,
      match: [/linkedin\.com/i, 'Please enter a valid LinkedIn URL'],
      default: '',
    },
    isResumePublic: {
      type: Boolean,
      default: false,
    },
    isMentoringOpen: {
      type: Boolean,
      default: true,
    },
    skills: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],
    mentoringSessions: {
      type: Number,
      default: 0,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    totalRatings: {
      type: Number,
      default: 0,
    },
    bio: {
      type: String,
      maxlength: [1000, 'Bio cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for populated user data
seniorProfileSchema.virtual('userDetails', {
  ref: 'User',
  localField: 'user',
  foreignField: '_id',
  justOne: true,
});

seniorProfileSchema.index({ company: 1 });
seniorProfileSchema.index({ role: 1 });
seniorProfileSchema.index({ joiningYear: 1 });
seniorProfileSchema.index({ isMentoringOpen: 1 });
seniorProfileSchema.index({ tags: 1 });

const SeniorProfile = mongoose.model('SeniorProfile', seniorProfileSchema);
export default SeniorProfile;

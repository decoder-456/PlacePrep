import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["student", "senior", "admin"],
      default: "student",
    },
    avatar: {
      type: String,
      default: "",
    },
    college: {
      type: String,
      trim: true,
      maxlength: [200, "College name cannot exceed 200 characters"],
    },
    branch: {
      type: String,
      trim: true,
    },
    graduationYear: {
      type: Number,
      min: [2000, "Invalid graduation year"],
      max: [2035, "Invalid graduation year"],
    },
    cgpa: {
      type: Number,
      min: [0, "CGPA cannot be negative"],
      max: [10, "CGPA cannot exceed 10"],
    },
    cpHandles: {
      leetcode: { type: String, trim: true, default: "" },
      codeforces: { type: String, trim: true, default: "" },
      codechef: { type: String, trim: true, default: "" },
      atcoder: { type: String, trim: true, default: "" },
      github: { type: String, trim: true, default: "" },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },

    verificationToken: {
      type: String,
      select: false,
    },
    verificationTokenExpiry: {
      type: Date,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpiry: {
      type: Date,
      select: false,
    },
    refreshToken: {
      type: String,
      select: false,
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    lastLoginAt: Date,
    isActive: {
      type: Boolean,
      default: true,
    },
    isResumePublic: { type: Boolean, default: false },
    resumeUrl: { type: String, default: "" },
    resumeCloudinaryId: { type: String, default: "" },
    resumeResourceType: { type: String, default: "image" }, 
    resumeOriginalName: { type: String, default: "" },
    resumeFileSize: { type: Number, default: 0 },
    resumeFileType: { type: String, default: "" },
    resumeUploadDate: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.refreshToken;
        delete ret.verificationToken;
        delete ret.passwordResetToken;
        return ret;
      },
    },
  },
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Instance method — safe user object (no sensitive fields)
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.verificationToken;
  delete obj.passwordResetToken;
  return obj;
};

userSchema.index({ role: 1 });
userSchema.index({ college: 1 });
userSchema.index({ graduationYear: 1 });

const User = mongoose.model("User", userSchema);
export default User;

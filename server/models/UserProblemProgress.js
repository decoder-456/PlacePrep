import mongoose from "mongoose";

const schema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  company:      { type: String, required: true, index: true, lowercase: true },
  problemId:    { type: Number, required: true },   // LeetCode problem ID
  problemTitle: { type: String },
  solved:       { type: Boolean, default: false },
  bookmarked:   { type: Boolean, default: false },
  solvedAt:     { type: Date },
}, { timestamps: true });

schema.index({ userId: 1, company: 1, problemId: 1 }, { unique: true });

export default mongoose.model("UserProblemProgress", schema);

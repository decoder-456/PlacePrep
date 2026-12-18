import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    company: { type: String, default: "" },
    role: { type: String, default: "" },
    year: { type: mongoose.Schema.Types.Mixed, default: "" },
    author: { type: String, default: "" },
    sourceId: { type: String, default: "" },
  },
  { _id: false },
);

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    standaloneQuery: {
      type: String,
      default: "",
    },
  },
  { timestamps: true },
);

const ragSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "New Coaching Session",
    },
    companyFilter: {
      type: String,
      trim: true,
      default: "",
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
  },
  { timestamps: true },
);

ragSessionSchema.index({ user: 1, updatedAt: -1 });

const RagSession = mongoose.model("RagSession", ragSessionSchema);
export default RagSession;

import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    fetchedAt: { type: Date, default: Date.now },
  },
  {
    versionKey: false, // Removes unused __v field
    minimize: false, // Preserves empty objects inside Mixed data
  },
);

// Auto-delete unused cache docs after 7 days (keeps 24h stale fallback working while saving DB space)
schema.index({ fetchedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default mongoose.model("PlatformCache", schema);

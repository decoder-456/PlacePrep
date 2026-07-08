import mongoose from "mongoose";

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  data: { type: mongoose.Schema.Types.Mixed },
  fetchedAt: { type: Date, default: Date.now }
});

export default mongoose.model("PlatformCache", schema);

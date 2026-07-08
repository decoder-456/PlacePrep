import mongoose from 'mongoose';

const ragDocumentSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ['experience', 'resume', 'tip'],
      required: true,
    },
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'sourceType',
      required: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    content: {
      type: String,
      required: true,
      maxlength: [5000, 'Chunk content too long'],
    },
    embedding: {
      type: [Number],
      default: [],
      select: false, // Don't return in queries by default (large array)
    },
    metadata: {
      company: { type: String, default: '' },
      role: { type: String, default: '' },
      year: { type: Number, default: null },
      tags: [{ type: String }],
      author: { type: String, default: '' },
    },
    pineconeId: {
      type: String,
      unique: true,
      sparse: true,
    },
    isIndexed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

ragDocumentSchema.index({ sourceType: 1, sourceId: 1 });
ragDocumentSchema.index({ 'metadata.company': 1 });
ragDocumentSchema.index({ isIndexed: 1 });

const RagDocument = mongoose.model('RagDocument', ragDocumentSchema);
export default RagDocument;

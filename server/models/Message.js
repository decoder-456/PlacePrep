import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      trim: true,
      maxlength: [10000, 'Message content cannot exceed 10000 characters'],
      default: '',
    },
    type: {
      type: String,
      enum: ['text', 'file', 'resume'],
      default: 'text',
    },
    fileUrl: {
      type: String,
      default: '',
    },
    fileCloudinaryId: {
      type: String,
      default: '',
    },
    fileName: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Generate a consistent conversationId from two user IDs
messageSchema.statics.generateConversationId = (userId1, userId2) => {
  const sorted = [userId1.toString(), userId2.toString()].sort();
  return sorted.join('_');
};

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ receiver: 1 });
messageSchema.index({ isRead: 1, receiver: 1 });

const Message = mongoose.model('Message', messageSchema);
export default Message;

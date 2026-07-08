import Message from '../models/Message.js';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import SeniorProfile from '../models/SeniorProfile.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * GET /api/chat/conversations
 */
export const getConversations = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Find all unique conversations for this user
    const messages = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { receiver: userId }],
          isDeleted: false,
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: '$conversationId',
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$isRead', false] }, { $eq: ['$receiver', userId] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { 'lastMessage.createdAt': -1 } },
      { $limit: 50 },
    ]);

    // Populate sender/receiver details
    const populated = await Promise.all(
      messages.map(async (conv) => {
        const lastMsg = conv.lastMessage;
        const otherId =
          lastMsg.sender.toString() === userId.toString()
            ? lastMsg.receiver
            : lastMsg.sender;

        const otherUser = await User.findById(otherId)
          .select('name avatar role')
          .lean();

        return {
          conversationId: conv._id,
          otherUser,
          lastMessage: {
            content: lastMsg.content,
            type: lastMsg.type,
            createdAt: lastMsg.createdAt,
            isRead: lastMsg.isRead,
            senderId: lastMsg.sender,
          },
          unreadCount: conv.unreadCount,
        };
      })
    );

    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/chat/messages/:conversationId
 */
export const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const userId = req.user._id;

    const messages = await Message.find({
      conversationId,
      isDeleted: false,
      $or: [{ sender: userId }, { receiver: userId }],
    })
      .populate('sender', 'name avatar')
      .populate('receiver', 'name avatar')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit, 10))
      .lean();

    // Mark messages as read
    await Message.updateMany(
      { conversationId, receiver: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({ success: true, data: messages.reverse() });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/chat/messages
 */
export const sendMessage = async (req, res, next) => {
  try {
    const { receiverId, content, type = 'text', fileUrl, fileName } = req.body;

    if (!receiverId) throw new AppError('Receiver ID is required', 400);
    if (!content && !fileUrl) throw new AppError('Message content or file is required', 400);

    const receiver = await User.findById(receiverId).lean();
    if (!receiver) throw new AppError('Receiver not found', 404);

    const conversationId = Message.generateConversationId(req.user._id, receiverId);

    const message = await Message.create({
      conversationId,
      sender: req.user._id,
      receiver: receiverId,
      content: content || '',
      type,
      fileUrl: fileUrl || '',
      fileName: fileName || '',
    });

    const populated = await message.populate([
      { path: 'sender', select: 'name avatar' },
      { path: 'receiver', select: 'name avatar' },
    ]);

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/chat/messages/:id/read
 */
export const markMessageRead = async (req, res, next) => {
  try {
    const message = await Message.findOne({
      _id: req.params.id,
      receiver: req.user._id,
    });

    if (!message) throw new AppError('Message not found', 404);

    message.isRead = true;
    message.readAt = new Date();
    await message.save();

    res.json({ success: true, data: { isRead: true } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/chat/conversations/find-or-create/:seniorId
 */
export const findOrCreateConversation = async (req, res, next) => {
  try {
    const { seniorId } = req.params;
    const studentId = req.user._id;

    if (studentId.toString() === seniorId.toString()) {
      throw new AppError('Cannot message yourself', 400);
    }

    const senior = await User.findById(seniorId).lean();
    if (!senior || senior.role !== 'senior') {
      throw new AppError('Target user is not a valid senior', 400);
    }

    const conversationId = Message.generateConversationId(studentId, seniorId);

    let conversation = await Conversation.findById(conversationId).populate('participants', 'name avatar role');

    if (!conversation) {
      const seniorProfile = await SeniorProfile.findOne({ user: seniorId }).lean();
      if (!seniorProfile || !seniorProfile.isMentoringOpen) {
        throw new AppError('This senior is not currently available for mentoring', 403);
      }

      conversation = await Conversation.create({
        _id: conversationId,
        participants: [studentId, seniorId],
      });
      conversation = await conversation.populate('participants', 'name avatar role');
    }

    const otherUser = conversation.participants.find(p => p._id.toString() !== studentId.toString());

    res.json({
      success: true,
      data: {
        conversationId: conversation._id,
        otherUser,
        lastMessage: conversation.lastMessage ? { content: conversation.lastMessage, createdAt: conversation.lastMessageAt } : null,
        unreadCount: 0,
      }
    });
  } catch (err) {
    next(err);
  }
};

export default { getConversations, getMessages, sendMessage, markMessageRead, findOrCreateConversation };

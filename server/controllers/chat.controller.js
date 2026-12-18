import Message from "../models/Message.js";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import SeniorProfile from "../models/SeniorProfile.js";
import { AppError } from "../middleware/errorHandler.js";

/**
 * Attach SeniorProfile metadata onto a user object when applicable
 */
const enrichOtherUser = async (otherUserDoc) => {
  if (!otherUserDoc) return null;
  if (otherUserDoc.role !== "senior") return otherUserDoc;

  const seniorProfile = await SeniorProfile.findOne({ user: otherUserDoc._id })
    .select("company role offerType joiningYear skills isMentoringOpen")
    .lean();

  return {
    ...otherUserDoc,
    seniorProfile: seniorProfile || null,
  };
};

/**
 * GET /api/chat/conversations
 */
export const getConversations = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // 1. Aggregate message stats per conversationId
    const messageStats = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { receiver: userId }],
          isDeleted: false,
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$conversationId",
          lastMessage: { $first: "$$ROOT" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$isRead", false] },
                    { $eq: ["$receiver", userId] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    // 2. Also load Conversation docs so newly opened chats (0 messages yet) stay visible
    const convDocs = await Conversation.find({ participants: userId })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(50)
      .lean();

    const seenIds = new Set();
    const mergedEntries = [];

    for (const stat of messageStats) {
      seenIds.add(stat._id);
      const lastMsg = stat.lastMessage;
      const otherId =
        lastMsg.sender.toString() === userId.toString()
          ? lastMsg.receiver
          : lastMsg.sender;

      mergedEntries.push({
        conversationId: stat._id,
        otherId,
        lastMessage: {
          content: lastMsg.content,
          type: lastMsg.type,
          createdAt: lastMsg.createdAt,
          isRead: lastMsg.isRead,
          senderId: lastMsg.sender,
        },
        unreadCount: stat.unreadCount,
        sortTime: new Date(lastMsg.createdAt).getTime(),
      });
    }

    for (const conv of convDocs) {
      if (seenIds.has(conv._id)) continue;
      const otherId = (conv.participants || []).find(
        (p) => p.toString() !== userId.toString(),
      );
      if (!otherId) continue;

      mergedEntries.push({
        conversationId: conv._id,
        otherId,
        lastMessage: conv.lastMessage
          ? { content: conv.lastMessage, createdAt: conv.lastMessageAt }
          : null,
        unreadCount: 0,
        sortTime: new Date(
          conv.lastMessageAt || conv.updatedAt || Date.now(),
        ).getTime(),
      });
    }

    mergedEntries.sort((a, b) => b.sortTime - a.sortTime);

    // 3. Populate user + senior profile metadata
    const populated = await Promise.all(
      mergedEntries.slice(0, 50).map(async (entry) => {
        const otherUserRaw = await User.findById(entry.otherId)
          .select(
            "name avatar role college branch graduationYear isOnline lastSeen",
          )
          .lean();

        const otherUser = await enrichOtherUser(otherUserRaw);

        return {
          conversationId: entry.conversationId,
          otherUser,
          lastMessage: entry.lastMessage,
          unreadCount: entry.unreadCount,
        };
      }),
    );

    res.json({
      success: true,
      data: populated.filter((c) => c.otherUser !== null),
    });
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
      .populate("sender", "name avatar")
      .populate("receiver", "name avatar")
      .sort("-createdAt")
      .skip(skip)
      .limit(parseInt(limit, 10))
      .lean();

    await Message.updateMany(
      { conversationId, receiver: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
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
    const { receiverId, content, type = "text", fileUrl, fileName } = req.body;

    if (!receiverId) throw new AppError("Receiver ID is required", 400);
    if (!content && !fileUrl)
      throw new AppError("Message content or file is required", 400);

    const receiver = await User.findById(receiverId).lean();
    if (!receiver) throw new AppError("Receiver not found", 404);

    const conversationId = Message.generateConversationId(
      req.user._id,
      receiverId,
    );

    const message = await Message.create({
      conversationId,
      sender: req.user._id,
      receiver: receiverId,
      content: content || "",
      type,
      fileUrl: fileUrl || "",
      fileName: fileName || "",
    });

    await Conversation.findByIdAndUpdate(
      conversationId,
      {
        $set: {
          lastMessage: content || fileName || "Shared an attachment",
          lastMessageAt: message.createdAt,
        },
        $addToSet: { participants: { $each: [req.user._id, receiverId] } },
      },
      { upsert: true },
    );

    const populated = await message.populate([
      { path: "sender", select: "name avatar" },
      { path: "receiver", select: "name avatar" },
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

    if (!message) throw new AppError("Message not found", 404);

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
      throw new AppError("Cannot message yourself", 400);
    }

    const senior = await User.findById(seniorId).lean();
    if (!senior || senior.role !== "senior") {
      throw new AppError("Target user is not a valid senior", 400);
    }

    const conversationId = Message.generateConversationId(studentId, seniorId);

    let conversation = await Conversation.findById(conversationId).populate(
      "participants",
      "name avatar role college branch graduationYear isOnline lastSeen",
    );

    if (!conversation) {
      const seniorProfile = await SeniorProfile.findOne({
        user: seniorId,
      }).lean();
      if (!seniorProfile || !seniorProfile.isMentoringOpen) {
        throw new AppError(
          "This senior is not currently available for mentoring",
          403,
        );
      }

      conversation = await Conversation.create({
        _id: conversationId,
        participants: [studentId, seniorId],
      });
      conversation = await conversation.populate(
        "participants",
        "name avatar role college branch graduationYear isOnline lastSeen",
      );
    }

    const otherRaw = conversation.participants.find(
      (p) => p._id.toString() !== studentId.toString(),
    );
    const otherUser = await enrichOtherUser(
      otherRaw?.toObject ? otherRaw.toObject() : otherRaw,
    );

    res.json({
      success: true,
      data: {
        conversationId: conversation._id,
        otherUser,
        lastMessage: conversation.lastMessage
          ? {
              content: conversation.lastMessage,
              createdAt: conversation.lastMessageAt,
            }
          : null,
        unreadCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

export default {
  getConversations,
  getMessages,
  sendMessage,
  markMessageRead,
  findOrCreateConversation,
};

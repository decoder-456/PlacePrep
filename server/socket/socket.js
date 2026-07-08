import jwt from 'jsonwebtoken';
import Message from '../models/Message.js';
import User from '../models/User.js';

const onlineUsers = new Map(); // userId -> socketId

export const initSocket = (io) => {
  // Middleware: authenticate JWT from handshake
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      socket.userId = payload.sub;
      socket.username = payload.name || 'User';
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;

    console.log(`[Socket] User connected: ${userId} (socket: ${socket.id})`);

    // Join user to their personal room
    socket.join(userId);

    // Mark as online in memory and DB
    onlineUsers.set(userId, socket.id);
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: null }).catch(console.error);

    // Notify contacts that user is online
    socket.broadcast.emit('user_online', { userId });

    // Handle send_message
    socket.on('send_message', async (data, ack) => {
      try {
        const { receiverId, content, type = 'text', fileUrl, fileName } = data;

        if (!receiverId || (!content && !fileUrl)) {
          if (typeof ack === 'function') ack({ error: 'Invalid message data' });
          return;
        }

        const conversationId = Message.generateConversationId(userId, receiverId);

        const message = await Message.create({
          conversationId,
          sender: userId,
          receiver: receiverId,
          content: content || '',
          type,
          fileUrl: fileUrl || '',
          fileName: fileName || '',
        });

        const populated = await Message.findById(message._id)
          .populate('sender', 'name avatar')
          .populate('receiver', 'name avatar')
          .lean();

        // Emit to receiver's room
        io.to(receiverId).emit('new_message', populated);

        // Delivery receipt to sender
        if (typeof ack === 'function') {
          ack({ success: true, message: populated });
        } else {
          socket.emit('message_delivered', { messageId: message._id, conversationId });
        }
      } catch (err) {
        console.error('[Socket] send_message error:', err.message);
        if (typeof ack === 'function') ack({ error: err.message });
      }
    });

    // Handle delete_message
    socket.on('delete_message', async (data, ack) => {
      try {
        const { messageId, receiverId } = data;
        
        // Find and ensure ownership
        const msg = await Message.findOne({ _id: messageId, sender: userId });
        if (!msg) {
          if (typeof ack === 'function') ack({ error: 'Message not found or unauthorized' });
          return;
        }

        // Soft delete
        msg.isDeleted = true;
        await msg.save();

        // Notify receiver
        io.to(receiverId).emit('message_deleted', { messageId, conversationId: msg.conversationId });
        
        if (typeof ack === 'function') ack({ success: true });
      } catch (err) {
        console.error('[Socket] delete_message error:', err.message);
        if (typeof ack === 'function') ack({ error: err.message });
      }
    });

    // Handle read_message
    socket.on('read_message', async (data) => {
      try {
        const { messageId, senderId } = data;

        await Message.findByIdAndUpdate(messageId, {
          $set: { isRead: true, readAt: new Date() },
        });

        // Notify sender of read receipt
        io.to(senderId).emit('message_read', { messageId, readAt: new Date() });
      } catch (err) {
        console.error('[Socket] read_message error:', err.message);
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      const { receiverId } = data;
      if (receiverId) {
        io.to(receiverId).emit('typing_start', { userId, conversationId: data.conversationId });
      }
    });

    socket.on('typing_stop', (data) => {
      const { receiverId } = data;
      if (receiverId) {
        io.to(receiverId).emit('typing_stop', { userId, conversationId: data.conversationId });
      }
    });

    // Check if another user is online
    socket.on('check_online', async (data, ack) => {
      const { targetUserId } = data;
      const isOnline = onlineUsers.has(targetUserId);
      if (typeof ack === 'function') {
        ack({ userId: targetUserId, isOnline });
      }
    });

    // Handle disconnect
    socket.on('disconnect', async (reason) => {
      console.log(`[Socket] User disconnected: ${userId} (reason: ${reason})`);

      onlineUsers.delete(userId);
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() }).catch(console.error);
      
      socket.broadcast.emit('user_offline', { userId });
    });

    // Error handler
    socket.on('error', (err) => {
      console.error(`[Socket] Error for user ${userId}:`, err.message);
    });
  });
};

export default { initSocket };

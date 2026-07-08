import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import toast from 'react-hot-toast';

let socketInstance = null;

export const useSocket = () => {
  const { user, accessToken } = useAuthStore();
  const {
    appendMessage,
    setUserOnline,
    setUserOffline,
    setTyping,
    markMessageRead,
    removeMessage,
  } = useChatStore();
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user || !accessToken) return;

    // Connect socket
    const socket = io(import.meta.env.VITE_SOCKET_URL || '', {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketInstance = socket;
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket.id);
    });

    socket.on('connect_error', (err) => {
      console.error('[Socket] Connect error:', err.message);
    });

    socket.on('new_message', (message) => {
      const conversationId = message.conversationId;
      appendMessage(conversationId, message);

      // Show toast notification if not in active conversation
      const activeConvId = useChatStore.getState().activeConversationId;
      if (activeConvId !== conversationId) {
        const senderName = message.sender?.name || 'Someone';
        toast(`💬 ${senderName}: ${message.content?.slice(0, 50) || 'Sent a file'}`, {
          icon: '💬',
        });
      }
    });

    socket.on('user_online', ({ userId }) => setUserOnline(userId));
    socket.on('user_offline', ({ userId }) => setUserOffline(userId));

    socket.on('message_read', ({ messageId }) => {
      // Update read status across conversations
      const allMessages = useChatStore.getState().messages;
      for (const convId of Object.keys(allMessages)) {
        markMessageRead(convId, messageId);
      }
    });

    socket.on('message_deleted', ({ messageId, conversationId }) => {
      removeMessage(conversationId, messageId);
    });

    socket.on('typing_start', ({ userId, conversationId }) => {
      setTyping(conversationId, userId, true);
    });

    socket.on('typing_stop', ({ userId, conversationId }) => {
      setTyping(conversationId, userId, false);
    });

    socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    return () => {
      socket.disconnect();
      socketInstance = null;
    };
  }, [user?._id, accessToken]);

  const sendMessage = useCallback((data, ack) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('send_message', data, ack);
  }, []);

  const emitTypingStart = useCallback((receiverId, conversationId) => {
    socketRef.current?.emit('typing_start', { receiverId, conversationId });
  }, []);

  const emitTypingStop = useCallback((receiverId, conversationId) => {
    socketRef.current?.emit('typing_stop', { receiverId, conversationId });
  }, []);

  const emitReadMessage = useCallback((messageId, senderId) => {
    socketRef.current?.emit('read_message', { messageId, senderId });
  }, []);

  const emitDeleteMessage = useCallback((messageId, receiverId, ack) => {
    socketRef.current?.emit('delete_message', { messageId, receiverId }, ack);
  }, []);

  return { sendMessage, emitTypingStart, emitTypingStop, emitReadMessage, emitDeleteMessage };
};

export const getSocket = () => socketInstance;
export default useSocket;

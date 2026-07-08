import api from './axiosInstance';

export const chatApi = {
  getConversations: () => api.get('/chat/conversations'),
  findOrCreateConversation: (seniorId) => api.get(`/chat/conversations/find-or-create/${seniorId}`),
  getMessages: (conversationId, params) =>
    api.get(`/chat/messages/${conversationId}`, { params }),
  sendMessage: (data) => api.post('/chat/messages', data),
  markRead: (messageId) => api.put(`/chat/messages/${messageId}/read`),
};

export default chatApi;

import api from './axiosInstance';

export const cpApi = {
  sync: () => api.post('/cp/sync'),
  getMyStats: () => api.get('/cp/stats/me'),
  getUserStats: (userId) => api.get(`/cp/stats/${userId}`),
  getLeaderboard: (params) => api.get('/cp/leaderboard', { params }),
  getMyStreak: () => api.get('/cp/streak/me'),
};

export default cpApi;

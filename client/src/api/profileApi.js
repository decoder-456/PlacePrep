import api from './axiosInstance';

export const profileApi = {
  getSeniors: (params) => api.get('/profiles/seniors', { params }),
  getSeniorById: (id) => api.get(`/profiles/seniors/${id}`),
  updateMe: (data) => api.put('/profiles/me', data),
  saveCpHandles: (handles) => api.post('/profiles/cp-handles', handles),
  compareWithSenior: (seniorId) => api.get(`/profiles/compare/${seniorId}`),
};

export default profileApi;

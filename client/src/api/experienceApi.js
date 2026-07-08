import api from './axiosInstance';

export const experienceApi = {
  getAll: (params) => api.get('/experiences', { params }),
  getById: (id) => api.get(`/experiences/${id}`),
  getByCompany: (company, params) => api.get(`/experiences/company/${company}`, { params }),
  create: (data) => api.post('/experiences', data),
  update: (id, data) => api.put(`/experiences/${id}`, data),
  delete: (id) => api.delete(`/experiences/${id}`),
  upvote: (id) => api.post(`/experiences/${id}/upvote`),
  comment: (id, text) => api.post(`/experiences/${id}/comment`, { text }),
};

export default experienceApi;

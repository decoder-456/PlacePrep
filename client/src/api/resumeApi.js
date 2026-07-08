import api from './axiosInstance';

export const resumeApi = {
  getAll: () => api.get('/resume'),
  create: (data) => api.post('/resume', data),
  update: (id, data) => api.put(`/resume/${id}`, data),
  delete: (id) => api.delete(`/resume/${id}`),
  analyze: (id) => api.post(`/resume/${id}/analyze`),
  export: async (id) => {
    const response = await api.post(`/resume/${id}/export`, {}, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resume.pdf';
    a.click();
    window.URL.revokeObjectURL(url);
  },
  getTemplates: () => api.get('/resume/templates'),
  getTemplateForCompany: (company) => api.get(`/resume/templates/${company}`),
};

export default resumeApi;

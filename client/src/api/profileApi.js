// import axiosInstance from "./axiosInstance";

// const profileApi = {
//   getSeniors: (params) => axiosInstance.get("/profiles/seniors", { params }),
//   getSeniorById: (id) => axiosInstance.get(`/profiles/seniors/${id}`),
//   getMyProfile: () => axiosInstance.get("/profiles/me"),
//   updateMe: (data) => axiosInstance.put("/profiles/me", data),
//   saveCpHandles: (handles) =>
//     axiosInstance.post("/profiles/cp-handles", handles),
//   compareWithSenior: (seniorId) =>
//     axiosInstance.get(`/profiles/compare/${seniorId}`),
// };

// export default profileApi;
import axiosInstance from './axiosInstance';

const profileApi = {
  getSeniors: (params) => axiosInstance.get('/profiles/seniors', { params }),
  getSeniorById: (id) => axiosInstance.get(`/profiles/seniors/${id}`),
  getMyProfile: () => axiosInstance.get('/profiles/me'),
  updateMe: (data) => axiosInstance.put('/profiles/me', data),
  uploadMyResume: (formData) =>
    axiosInstance.post('/profiles/me/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  toggleResumeVisibility: (isResumePublic) =>
    axiosInstance.patch('/profiles/me/resume/visibility', { isResumePublic }),
  deleteMyResume: () => axiosInstance.delete('/profiles/me/resume'),
  getUserResume: (userId) => axiosInstance.get(`/profiles/${userId}/resume`),
  saveCpHandles: (handles) => axiosInstance.post('/profiles/cp-handles', handles),
  compareWithSenior: (seniorId) => axiosInstance.get(`/profiles/compare/${seniorId}`),
};

export default profileApi;

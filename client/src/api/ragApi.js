import axiosInstance from './axiosInstance';
import { useAuthStore } from '../store/authStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const ragApi = {
  /**
   * Stream chat using SSE — returns fetch Response
   */
  chatStream: async (message, companyFilter = '') => {
    let token = useAuthStore.getState().accessToken;
    let res = await fetch(`${API_BASE}/rag/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message, companyFilter }),
    });

    // If fetch gets 401, the token might be expired.
    // Trigger axios interceptor to handle the refresh logic.
    if (res.status === 401) {
      try {
        await axiosInstance.get('/rag/suggestions');
      } catch (e) {
        // ignore errors from dummy call
      }
      token = useAuthStore.getState().accessToken;
      res = await fetch(`${API_BASE}/rag/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message, companyFilter }),
      });
    }

    return res;
  },

  getSuggestions: async () => {
    const res = await axiosInstance.get('/rag/suggestions');
    return res.data;
  },
};

export default ragApi;

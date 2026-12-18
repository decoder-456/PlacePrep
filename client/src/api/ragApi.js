import axios from "axios";
import { useAuthStore } from "../store/authStore";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

const getFreshToken = async () => {
  const { accessToken, refreshToken, setTokens, logout } =
    useAuthStore.getState();
  if (!accessToken) return null;

  try {
    const [, payload] = accessToken.split(".");
    const { exp } = JSON.parse(atob(payload));
    if (exp * 1000 >= Date.now() + 10_000) return accessToken;
  } catch {
    // Fall through to refresh
  }

  if (!refreshToken) {
    logout();
    throw new Error("401 Unauthorized");
  }

  try {
    const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
    const { accessToken: newAccess, refreshToken: newRefresh } = res.data.data;
    setTokens(newAccess, newRefresh);
    return newAccess;
  } catch {
    logout();
    throw new Error("401 Unauthorized");
  }
};

const authHeaders = async () => {
  const token = await getFreshToken();
  if (!token) throw new Error("401 Unauthorized");
  return { Authorization: `Bearer ${token}` };
};

const ragApi = {
  /**
   * Stream a multi-turn RAG response via SSE.
   */
  chatStream: async (message, companyFilter = "", sessionId = null) => {
    const token = await getFreshToken();
    if (!token) throw new Error("401 Unauthorized");

    return fetch(`${API_BASE}/rag/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message,
        companyFilter: companyFilter || undefined,
        sessionId: sessionId || undefined,
      }),
    });
  },

  getSessions: async () => {
    const headers = await authHeaders();
    const res = await axios.get(`${API_BASE}/rag/sessions`, { headers });
    return res.data.data || [];
  },

  getSessionById: async (id) => {
    const headers = await authHeaders();
    const res = await axios.get(`${API_BASE}/rag/sessions/${id}`, { headers });
    return res.data.data;
  },

  renameSession: async (id, title) => {
    const headers = await authHeaders();
    const res = await axios.patch(
      `${API_BASE}/rag/sessions/${id}`,
      { title },
      { headers },
    );
    return res.data.data;
  },

  deleteSession: async (id) => {
    const headers = await authHeaders();
    const res = await axios.delete(`${API_BASE}/rag/sessions/${id}`, {
      headers,
    });
    return res.data;
  },

  getSuggestions: async () => {
    const headers = await authHeaders();
    const res = await axios.get(`${API_BASE}/rag/suggestions`, { headers });
    return res.data.data || [];
  },
};

export default ragApi;

/**
 * resumeAgentApi.js
 * SSE & REST client for the LangGraph resume builder agent and saved ResumeVersion history.
 */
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
    throw new Error("Session expired. Please log in again.");
  }

  try {
    const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
    const { accessToken: newAccess, refreshToken: newRefresh } = res.data.data;
    setTokens(newAccess, newRefresh);
    return newAccess;
  } catch {
    logout();
    throw new Error("Session expired. Please log in again.");
  }
};

const authHeaders = async () => {
  const token = await getFreshToken();
  if (!token) throw new Error("You must be logged in.");
  return { Authorization: `Bearer ${token}` };
};

const fetchWithAuth = async (url, body, token) =>
  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

const readStream = async (response, callbacks) => {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop();

    for (const chunk of chunks) {
      if (!chunk.trim() || chunk.startsWith(": ping")) continue;

      const lines = chunk.split("\n");
      let eventName = "";
      let dataStr = "";

      for (const line of lines) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr = line.slice(5).trim();
      }

      if (!dataStr) continue;

      try {
        const data = JSON.parse(dataStr);
        switch (eventName) {
          case "step":
            callbacks.onStep?.(data);
            break;
          case "latex":
            callbacks.onLatex?.(data);
            break;
          case "score":
            callbacks.onScore?.(data);
            break;
          case "done":
            callbacks.onDone?.(data);
            break;
          case "error":
            callbacks.onError?.(data);
            break;
          default:
            break;
        }
      } catch {
        // Skip malformed chunk
      }
    }
  }
};

export const buildResume = async (
  userData,
  targetCompany,
  templateId,
  callbacks = {},
  jobDescription = "",
  title = "",
) => {
  let token;
  try {
    token = await getFreshToken();
  } catch (err) {
    callbacks.onError?.({ message: err.message });
    return;
  }

  if (!token) {
    callbacks.onError?.({
      message: "You must be logged in to build a resume.",
    });
    return;
  }

  const url = `${API_BASE}/resume/agent/build`;
  const body = { userData, targetCompany, templateId, jobDescription, title };

  let response = await fetchWithAuth(url, body, token);

  if (response.status === 401) {
    try {
      const { refreshToken, setTokens } = useAuthStore.getState();
      if (!refreshToken) throw new Error("No refresh token");

      const res = await axios.post(`${API_BASE}/auth/refresh`, {
        refreshToken,
      });
      const { accessToken: newAccess, refreshToken: newRefresh } =
        res.data.data;
      setTokens(newAccess, newRefresh);
      token = newAccess;

      response = await fetchWithAuth(url, body, token);
    } catch {
      useAuthStore.getState().logout();
      callbacks.onError?.({ message: "Session expired. Please log in again." });
      return;
    }
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    callbacks.onError?.({
      message: err.message || `Server error (${response.status})`,
    });
    return;
  }

  await readStream(response, callbacks);
};

export const refineLatex = async (
  latex,
  feedback,
  jobDescription = "",
  versionId = null,
  userData = null,
) => {
  const headers = await authHeaders();
  const res = await axios.post(
    `${API_BASE}/resume/agent/refine`,
    { latex, feedback, jobDescription, versionId, userData },
    { headers },
  );
  return res.data.data.latex;
};

export const parseResume = async (file) => {
  const headers = await authHeaders();
  const formData = new FormData();
  formData.append("resume", file);

  const res = await axios.post(`${API_BASE}/resume/agent/parse`, formData, {
    headers,
  });
  return res.data;
};

export const improveText = async (text, section, targetCompany) => {
  const headers = await authHeaders();
  const res = await axios.post(
    `${API_BASE}/resume/agent/improve`,
    { text, section, targetCompany },
    { headers },
  );
  return res.data;
};

export const compareJd = async (resumeData, jobDescription) => {
  const headers = await authHeaders();
  const res = await axios.post(
    `${API_BASE}/resume/agent/compare-jd`,
    { resumeData, jobDescription },
    { headers },
  );
  return res.data;
};

// ─── Saved Resume Version History APIs ────────────────────────────────────────

export const getVersions = async () => {
  const headers = await authHeaders();
  const res = await axios.get(`${API_BASE}/resume/agent/versions`, { headers });
  return res.data.data || [];
};

export const getVersionById = async (id) => {
  const headers = await authHeaders();
  const res = await axios.get(`${API_BASE}/resume/agent/versions/${id}`, {
    headers,
  });
  return res.data.data;
};

export const saveVersion = async (payload) => {
  const headers = await authHeaders();
  const res = await axios.post(`${API_BASE}/resume/agent/versions`, payload, {
    headers,
  });
  return res.data.data;
};

export const updateVersion = async (id, payload) => {
  const headers = await authHeaders();
  const res = await axios.patch(
    `${API_BASE}/resume/agent/versions/${id}`,
    payload,
    { headers },
  );
  return res.data.data;
};

export const deleteVersion = async (id) => {
  const headers = await authHeaders();
  const res = await axios.delete(`${API_BASE}/resume/agent/versions/${id}`, {
    headers,
  });
  return res.data;
};

export default {
  buildResume,
  refineLatex,
  parseResume,
  improveText,
  compareJd,
  getVersions,
  getVersionById,
  saveVersion,
  updateVersion,
  deleteVersion,
};

/**
 * resumeAgentApi.js
 * SSE client for the LangGraph resume builder agent.
 *
 * Uses the Zustand auth store directly (same as axiosInstance) and mirrors
 * the refresh-and-retry logic so expired JWTs are handled transparently.
 */

import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

// ─── Token helpers ────────────────────────────────────────────────────────────
const getToken = () => useAuthStore.getState().accessToken;

/**
 * If the access token is expired, use the refresh token to get a fresh one
 * and update the store — mirrors the axios interceptor logic.
 * Returns the valid access token (or throws if refresh also fails).
 */
const getFreshToken = async () => {
  const { accessToken, refreshToken, setTokens, logout } = useAuthStore.getState();

  // If no token at all, nothing to refresh
  if (!accessToken) return null;

  // Check if token is expired by decoding the payload (no verification needed client-side)
  try {
    const [, payload] = accessToken.split('.');
    const { exp } = JSON.parse(atob(payload));
    const isExpired = exp * 1000 < Date.now() + 10_000; // 10 s buffer

    if (!isExpired) return accessToken; // still valid
  } catch {
    // Malformed token — fall through to try refresh
  }

  // Token expired — attempt refresh
  if (!refreshToken) {
    logout();
    throw new Error('Session expired. Please log in again.');
  }

  try {
    const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
    const { accessToken: newAccess, refreshToken: newRefresh } = res.data.data;
    setTokens(newAccess, newRefresh);
    return newAccess;
  } catch {
    logout();
    throw new Error('Session expired. Please log in again.');
  }
};

// ─── SSE fetch with auth ──────────────────────────────────────────────────────
const fetchWithAuth = async (url, body, token) =>
  fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

// ─── Stream reader ────────────────────────────────────────────────────────────
const readStream = async (response, callbacks) => {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop(); // keep incomplete trailing chunk

    for (const chunk of chunks) {
      if (!chunk.trim() || chunk.startsWith(': ping')) continue;

      const lines = chunk.split('\n');
      let eventName = '';
      let dataStr = '';

      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr = line.slice(5).trim();
      }

      if (!dataStr) continue;

      try {
        const data = JSON.parse(dataStr);
        switch (eventName) {
          case 'step':  callbacks.onStep?.(data);  break;
          case 'latex': callbacks.onLatex?.(data); break;
          case 'score': callbacks.onScore?.(data); break;
          case 'done':  callbacks.onDone?.(data);  break;
          case 'error': callbacks.onError?.(data); break;
          default: break;
        }
      } catch {
        // Malformed JSON — skip
      }
    }
  }
};

// ─── Public API ───────────────────────────────────────────────────────────────
/**
 * Build a resume via the LangGraph agent.
 * Automatically refreshes the JWT if expired before sending.
 *
 * @param {object} userData       - Structured resume form data
 * @param {string} targetCompany
 * @param {string} templateId
 * @param {object} callbacks      - { onStep, onLatex, onScore, onDone, onError }
 */
export const buildResume = async (userData, targetCompany, templateId, callbacks = {}) => {
  let token;

  try {
    token = await getFreshToken();
  } catch (err) {
    callbacks.onError?.({ message: err.message });
    return;
  }

  if (!token) {
    callbacks.onError?.({ message: 'You must be logged in to build a resume.' });
    return;
  }

  const url = `${API_BASE}/resume/agent/build`;
  const body = { userData, targetCompany, templateId };

  let response = await fetchWithAuth(url, body, token);

  // If 401 after a "fresh" token — try one more refresh (edge case: clock skew)
  if (response.status === 401) {
    try {
      const { refreshToken, setTokens, logout } = useAuthStore.getState();
      if (!refreshToken) throw new Error('No refresh token');

      const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
      const { accessToken: newAccess, refreshToken: newRefresh } = res.data.data;
      setTokens(newAccess, newRefresh);
      token = newAccess;

      response = await fetchWithAuth(url, body, token);
    } catch {
      useAuthStore.getState().logout();
      callbacks.onError?.({ message: 'Session expired. Please log in again.' });
      return;
    }
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    callbacks.onError?.({ message: err.message || `Server error (${response.status})` });
    return;
  }

  await readStream(response, callbacks);
};

export const parseResume = async (file) => {
  let token = await getFreshToken();
  if (!token) throw new Error('You must be logged in.');

  const formData = new FormData();
  formData.append('resume', file);

  const res = await axios.post(`${API_BASE}/resume/agent/parse`, formData, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export const improveText = async (text, section, targetCompany) => {
  let token = await getFreshToken();
  if (!token) throw new Error('You must be logged in.');

  const res = await axios.post(`${API_BASE}/resume/agent/improve`, { text, section, targetCompany }, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export const compareJd = async (resumeData, jobDescription) => {
  let token = await getFreshToken();
  if (!token) throw new Error('You must be logged in.');

  const res = await axios.post(`${API_BASE}/resume/agent/compare-jd`, { resumeData, jobDescription }, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export default { buildResume, parseResume, improveText, compareJd };

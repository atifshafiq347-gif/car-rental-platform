import axios from "axios";
import { API_URL } from "../lib/runtime";

const TOKEN_KEY = "token";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    config.headers = config.headers || {};
    // Never overwrite an Authorization header that a caller set explicitly
    // (e.g. validating an OAuth token before persisting it).
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error.config?.url || "");
    // A failed credential/OTP attempt is not an expired session, so never
    // redirect away from the auth form or clear an unrelated stored token.
    const isAuthAttempt = /\/auth\/(login|register|otp|forgot-password|reset-password)/.test(requestUrl);

    if (error.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  },
);

export default api;

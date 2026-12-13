/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);
const TOKEN_KEY = "token";
const USER_KEY = "user";

function readStoredUser() {
  try {
    const stored = localStorage.getItem(USER_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

function persistSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      if (!storedToken) {
        if (active) setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        const currentUser = response.data?.user ?? response.data;
        if (active && currentUser) {
          setToken(storedToken);
          setUser(currentUser);
          persistSession(storedToken, currentUser);
        }
      } catch {
        // The API interceptor clears invalid sessions and redirects on 401.
        if (active && !localStorage.getItem(TOKEN_KEY)) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const persistAuthResponse = useCallback((data) => {
    const nextToken = data?.token;
    const nextUser = data?.user;
    if (!nextToken || !nextUser) {
      throw new Error("The server did not return a valid session.");
    }
    persistSession(nextToken, nextUser);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const requestLoginOtp = useCallback(async (credentials) => {
    const response = await api.post("/auth/login/request-otp", credentials);
    return response.data;
  }, []);

  const verifyLoginOtp = useCallback(
    async (payload) => {
      const response = await api.post("/auth/login/verify-otp", payload);
      return persistAuthResponse(response.data);
    },
    [persistAuthResponse],
  );

  const requestRegisterOtp = useCallback(async (details) => {
    const response = await api.post("/auth/register/request-otp", details);
    return response.data;
  }, []);

  const verifyRegisterOtp = useCallback(
    async (payload) => {
      const response = await api.post("/auth/register/verify-otp", payload);
      return persistAuthResponse(response.data);
    },
    [persistAuthResponse],
  );

  const resendOtp = useCallback(async (challengeId) => {
    const response = await api.post("/auth/otp/resend", { challengeId });
    return response.data;
  }, []);

  const requestPasswordReset = useCallback(async (identifier) => {
    const payload = typeof identifier === "string" ? { email: identifier } : identifier;
    const response = await api.post("/auth/forgot-password", payload);
    return response.data;
  }, []);

  const resetPassword = useCallback(async (payload) => {
    const response = await api.post("/auth/reset-password", payload);
    return response.data;
  }, []);

  const completeOAuthLogin = useCallback(async (oauthToken) => {
    if (!oauthToken) throw new Error("Missing OAuth session token.");
    // Verify the token with the backend before persisting it in this browser.
    const response = await api.get("/auth/me", {
      headers: { Authorization: `Bearer ${oauthToken}` },
    });
    const nextUser = response.data?.user ?? response.data;
    if (!nextUser?._id && !nextUser?.id) {
      throw new Error("The server did not return a valid user session.");
    }
    persistSession(oauthToken, nextUser);
    setToken(oauthToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(() => {
    // Best-effort server-side revocation: bumping tokenVersion invalidates
    // every issued JWT for this account, including a stolen copy.
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (currentToken) {
      api
        .post("/auth/logout", {}, { headers: { Authorization: `Bearer ${currentToken}` } })
        .catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const updateToken = useCallback((nextToken) => {
    if (!nextToken) return;
    localStorage.setItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser((currentUser) => {
      const nextUser =
        typeof updatedUser === "function"
          ? updatedUser(currentUser)
          : { ...(currentUser || {}), ...updatedUser };
      if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      else localStorage.removeItem(USER_KEY);
      return nextUser;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      requestLoginOtp,
      verifyLoginOtp,
      requestRegisterOtp,
      verifyRegisterOtp,
      resendOtp,
      requestPasswordReset,
      resetPassword,
      completeOAuthLogin,
      logout,
      updateUser,
      updateToken,
    }),
    [
      user,
      token,
      loading,
      requestLoginOtp,
      verifyLoginOtp,
      requestRegisterOtp,
      verifyRegisterOtp,
      resendOtp,
      requestPasswordReset,
      resetPassword,
      completeOAuthLogin,
      logout,
      updateUser,
      updateToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}

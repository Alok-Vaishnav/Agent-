"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiRequest } from "../services/api.js";
import { Toast } from "./Toast.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [usage, setUsage] = useState(null);
  const [status, setStatus] = useState("loading");
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast((current) => current?.message === message ? current : { id: Date.now(), message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const refreshSession = useCallback(async () => {
    try {
      const result = await apiRequest("/api/auth/me");
      setUser(result.data.user);
      setUsage(result.data.usage);
      setStatus("ready");
      return result.data;
    } catch (error) {
      setUser(null);
      setUsage(null);
      setStatus("ready");
      if (error.isNetworkError) showToast(error.message);
      return null;
    }
  }, [showToast]);

  const setSession = useCallback((data) => {
    setUser(data.user);
    setUsage(data.usage);
    setStatus("ready");
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setUsage(null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const value = useMemo(
    () => ({
      user,
      usage,
      status,
      setSession,
      clearSession,
      refreshSession,
      setUsage,
      showToast,
      clearToast,
    }),
    [user, usage, status, setSession, clearSession, refreshSession, showToast, clearToast],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <Toast toast={toast} onClose={clearToast} />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}

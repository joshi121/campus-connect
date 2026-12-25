import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const r = await api.get('/auth/me');
      setUser(r.data.user);
      return r.data.user;
    } catch {
      localStorage.removeItem('cc_jwt');
      setUser(null);
      return null;
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, []);

  const login = async (data) => {
    const r = await api.post('/auth/login', data);
    if (r.data.token) localStorage.setItem('cc_jwt', r.data.token);
    setUser(r.data.user);
    return r.data.user;
  };

  const sendOtp = async (data) => {
    const r = await api.post('/auth/send-otp', data);
    return r.data;
  };

  const signup = async (data) => {
    const r = await api.post('/auth/signup', data);
    if (r.data.token) localStorage.setItem('cc_jwt', r.data.token);
    setUser(r.data.user);
    return r.data.user;
  };

  const logout = async () => {
    await api.post('/auth/logout');
    localStorage.removeItem('cc_jwt');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, sendOtp, signup, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

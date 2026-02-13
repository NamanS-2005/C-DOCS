import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface AuthUser {
  id: string;
  email: string;
  name: string;
  color: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getStoredToken(): string | null {
  try {
    return localStorage.getItem('cdocs-token');
  } catch {
    return null;
  }
}

function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem('cdocs-auth-user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [user, setUser] = useState<AuthUser | null>(getStoredUser);
  const [loading, setLoading] = useState(!!getStoredToken());

  // Validate token on mount
  useEffect(() => {
    const savedToken = getStoredToken();
    if (savedToken) {
      fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error();
          return res.json();
        })
        .then((data) => {
          setUser(data);
          localStorage.setItem('cdocs-auth-user', JSON.stringify(data));
        })
        .catch(() => {
          // Token invalid — clear
          setToken(null);
          setUser(null);
          localStorage.removeItem('cdocs-token');
          localStorage.removeItem('cdocs-auth-user');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('cdocs-token', data.token);
    localStorage.setItem('cdocs-auth-user', JSON.stringify(data.user));

    // Also update legacy user context in localStorage for CRDT collaboration
    localStorage.setItem('cdocs-user', JSON.stringify({
      id: data.user.id,
      name: data.user.name,
      color: data.user.color,
    }));
  }, []);

  const signup = useCallback(async (email: string, password: string, name: string) => {
    const res = await fetch(`${API_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Signup failed');

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('cdocs-token', data.token);
    localStorage.setItem('cdocs-auth-user', JSON.stringify(data.user));

    localStorage.setItem('cdocs-user', JSON.stringify({
      id: data.user.id,
      name: data.user.name,
      color: data.user.color,
    }));
  }, []);

  const googleLogin = useCallback(async (credential: string) => {
    const res = await fetch(`${API_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Google login failed');

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('cdocs-token', data.token);
    localStorage.setItem('cdocs-auth-user', JSON.stringify(data.user));

    localStorage.setItem('cdocs-user', JSON.stringify({
      id: data.user.id,
      name: data.user.name,
      color: data.user.color,
    }));
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('cdocs-token');
    localStorage.removeItem('cdocs-auth-user');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        loading,
        login,
        signup,
        googleLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

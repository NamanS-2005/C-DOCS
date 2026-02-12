import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { v4 as uuidv4 } from 'uuid';

interface User {
  id: string;
  name: string;
  color: string;
}

interface UserContextType {
  user: User;
  setUser: (user: User) => void;
}

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9', '#F0B27A', '#82E0AA',
];

function getRandomColor(): string {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function getStoredUser(): User {
  try {
    const stored = localStorage.getItem('cdocs-user');
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    id: uuidv4(),
    name: `User-${Math.floor(Math.random() * 9999)}`,
    color: getRandomColor(),
  };
}

const UserContext = createContext<UserContextType | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User>(getStoredUser);

  const setUser = (u: User) => {
    setUserState(u);
    localStorage.setItem('cdocs-user', JSON.stringify(u));
  };

  useEffect(() => {
    localStorage.setItem('cdocs-user', JSON.stringify(user));
  }, []);

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextType {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
}

// Re-export for convenience – avoid "uuid" import issues in lib0
function uuidv4Fallback(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

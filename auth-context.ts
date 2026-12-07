import { createContext, useContext } from 'react';
import type { UserPublic } from '@/types';

export interface AuthContextValue {
  user: UserPublic | null;
  loading: boolean;
  setUser: (user: UserPublic | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

import { createContext, useContext } from 'react';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  provider: 'email' | 'google';
  avatarUrl?: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  isSupabaseEnabled: boolean;
  signInModalOpen: boolean;
  pendingRedirect: string | null;
  authPromptReason: string | null;
  openSignIn: (redirectPath?: string, reason?: string) => void;
  closeSignIn: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: (googleProfile?: { name: string; email: string }) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Hook for reading authentication state and triggering sign-in/sign-out flows. */
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

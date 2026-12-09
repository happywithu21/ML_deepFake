import React, { useState, useEffect } from 'react';
import { supabase, IS_SUPABASE_CONFIGURED } from '../lib/supabaseClient';
import { AuthContext, AuthUser } from './authContextStore';
import { generateSecureToken, sanitizeInternalPath } from '../utils/security';

export type { AuthUser } from './authContextStore';

interface StoredLocalUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}

const USERS_STORAGE_KEY = 'deceptra_registered_users';
const SESSION_STORAGE_KEY = 'deceptra_active_session';

function readLocalFallbackSession(): AuthUser | null {
  if (supabase) return null;
  try {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as AuthUser) : null;
  } catch {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => readLocalFallbackSession());
  const [loading, setLoading] = useState(() => Boolean(supabase));
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0] ||
            'User',
          email: session.user.email || '',
          provider: session.user.app_metadata?.provider === 'google' ? 'google' : 'email',
          avatarUrl: session.user.user_metadata?.avatar_url
        });
      }
      setLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0] ||
            'User',
          email: session.user.email || '',
          provider: session.user.app_metadata?.provider === 'google' ? 'google' : 'email',
          avatarUrl: session.user.user_metadata?.avatar_url
        });
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

function readStoredLocalUsers(): StoredLocalUser[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredLocalUser[]) : [];
  } catch {
    localStorage.removeItem(USERS_STORAGE_KEY);
    return [];
  }
}

  const openSignIn = (redirectPath?: string, reason?: string) => {
    setPendingRedirect(redirectPath ? sanitizeInternalPath(redirectPath, '/dashboard') : null);
    setAuthPromptReason(reason || null);
    setSignInModalOpen(true);
  };

  const closeSignIn = () => {
    setSignInModalOpen(false);
    setPendingRedirect(null);
    setAuthPromptReason(null);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!cleanName || !cleanEmail || password.length < 8) {
      return { ok: false, error: 'Please provide your name, valid email, and password (min 8 chars).' };
    }

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
          emailRedirectTo: `${window.location.origin}/dashboard`
        }
      });
      if (error) return { ok: false, error: error.message };
      if (data.session?.user) {
        setUser({
          id: data.session.user.id,
          name: cleanName,
          email: data.session.user.email || cleanEmail,
          provider: 'email'
        });
        return { ok: true };
      }
      if (data.user && !data.session) {
        return {
          ok: false,
          error: 'Account created! Check your inbox for the Supabase confirmation link, then sign in.'
        };
      }
      return { ok: false, error: 'Unable to complete sign up. Please try again.' };
    }

    const users = readStoredLocalUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists. Please sign in.' };
    }

    const passwordHash = await hashPassword(password);
    const newUser: StoredLocalUser = {
      id: generateSecureToken('usr_'),
      name: cleanName,
      email: cleanEmail,
      passwordHash
    };
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify([...users, newUser]));

    const sessionUser: AuthUser = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      provider: 'email'
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return { ok: true };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Email and password are required.' };
    }

    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    const users = readStoredLocalUsers();
    const found = users.find((u) => u.email === cleanEmail);

    if (!found) {
      return { ok: false, error: 'No account found with this email. Switch to Create Account first.' };
    }

    const inputHash = await hashPassword(password);
    if (found.passwordHash !== inputHash) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }

    const sessionUser: AuthUser = {
      id: found.id,
      name: found.name,
      email: found.email,
      provider: 'email'
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return { ok: true };
  };

  const signInWithGoogle = async (googleProfile?: { name: string; email: string }) => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`
        }
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    if (!googleProfile?.email?.includes('@')) {
      return { ok: false, error: 'Please enter a valid Google email address.' };
    }

    const cleanEmail = googleProfile.email.trim().toLowerCase();
    const displayName = googleProfile.name.trim() || cleanEmail.split('@')[0];

    const sessionUser: AuthUser = {
      id: generateSecureToken('goog_'),
      name: displayName,
      email: cleanEmail,
      provider: 'google'
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
    return { ok: true };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(SESSION_STORAGE_KEY);
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('deceptra_user_cases_') || key === 'dcp_apiKey') {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage restrictions
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseEnabled: IS_SUPABASE_CONFIGURED,
        signInModalOpen,
        pendingRedirect,
        authPromptReason,
        openSignIn,
        closeSignIn,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

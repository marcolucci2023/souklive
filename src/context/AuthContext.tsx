import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile, Seller } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  seller: Seller | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(supabase));

  const loadAccountData = useCallback(async (userId: string) => {
    if (!supabase) return;

    const [{ data: profileData }, { data: sellerData }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, role, display_name, is_blocked, blocked_at, blocked_reason, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle(),
      supabase.from('sellers').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    setProfile((profileData as Profile | null) ?? null);
    setSeller((sellerData as Seller | null) ?? null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        if (data.session?.user) {
          await loadAccountData(data.session.user.id);
        }
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        await loadAccountData(nextSession.user.id);
      } else {
        setProfile(null);
        setSeller(null);
      }
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAccountData]);

  const refreshAccount = useCallback(async () => {
    if (session?.user) {
      await loadAccountData(session.user.id);
    }
  }, [session?.user, loadAccountData]);

  const signInWithEmail = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase non configuré' };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? error.message : null };
  };

  const signUpWithEmail = async (email: string, password: string, displayName: string) => {
    if (!supabase) return { error: 'Supabase non configuré', needsEmailConfirmation: false };

    const trimmedDisplayName = displayName.trim();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        ...(trimmedDisplayName
          ? {
              data: {
                display_name: trimmedDisplayName,
              },
            }
          : {}),
      },
    });

    if (error) {
      return { error: error.message, needsEmailConfirmation: false };
    }

    const needsEmailConfirmation = !data.session;
    if (data.session?.user) {
      await loadAccountData(data.session.user.id);
    }

    return { error: null, needsEmailConfirmation };
  };

  const signInWithGoogle = async () => {
    if (!supabase) return { error: 'Supabase non configuré' };

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      return { error: error.message };
    }
    return { error: null };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        seller,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { slugifyShopName } from '../lib/validation';
import type { Profile, Seller } from '../types/database';

export type SignupRoleChoice = 'buyer' | 'seller';

export interface SignupExtraFields {
  city?: string;
  whatsappPhone?: string | null;
  shopName?: string;
  shopCategory?: string;
  shopWhatsapp?: string | null;
}

export interface PendingSellerDraft {
  shopName: string;
  city: string;
  category: string;
  whatsappNumber: string;
}

const PENDING_ROLE_KEY = 'souklive_pending_role';
const PENDING_SELLER_DRAFT_KEY = 'souklive_pending_seller_draft';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  seller: Seller | null;
  loading: boolean;
  pendingSellerOnboarding: boolean;
  pendingSellerDraft: PendingSellerDraft | null;
  clearPendingSellerOnboarding: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string,
    roleChoice: SignupRoleChoice,
    extra?: SignupExtraFields
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithGoogle: (roleChoice: SignupRoleChoice) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readPendingSellerDraft(): PendingSellerDraft | null {
  try {
    const raw = window.localStorage.getItem(PENDING_SELLER_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingSellerDraft;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(supabase));
  const [pendingSellerOnboarding, setPendingSellerOnboarding] = useState<boolean>(false);
  const [pendingSellerDraft, setPendingSellerDraft] = useState<PendingSellerDraft | null>(null);

  const loadAccountData = useCallback(async (userId: string) => {
    if (!supabase) return;

    const [{ data: profileData }, { data: sellerData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('sellers').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    setProfile((profileData as Profile | null) ?? null);
    setSeller((sellerData as Seller | null) ?? null);

    const pendingRole = window.localStorage.getItem(PENDING_ROLE_KEY);
    if (pendingRole === 'seller' && !sellerData) {
      setPendingSellerDraft(readPendingSellerDraft());
      setPendingSellerOnboarding(true);
    } else if (sellerData) {
      window.localStorage.removeItem(PENDING_ROLE_KEY);
      window.localStorage.removeItem(PENDING_SELLER_DRAFT_KEY);
      setPendingSellerDraft(null);
      setPendingSellerOnboarding(false);
    }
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
        setPendingSellerOnboarding(false);
        setPendingSellerDraft(null);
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

  const clearPendingSellerOnboarding = useCallback(() => {
    window.localStorage.removeItem(PENDING_ROLE_KEY);
    window.localStorage.removeItem(PENDING_SELLER_DRAFT_KEY);
    setPendingSellerDraft(null);
    setPendingSellerOnboarding(false);
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase non configuré' };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? error.message : null };
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    fullName: string,
    roleChoice: SignupRoleChoice,
    extra?: SignupExtraFields
  ) => {
    if (!supabase) return { error: 'Supabase non configuré', needsEmailConfirmation: false };
    window.localStorage.setItem(PENDING_ROLE_KEY, roleChoice);

    if (roleChoice === 'seller' && extra?.shopName && extra?.shopWhatsapp) {
      const draft: PendingSellerDraft = {
        shopName: extra.shopName.trim(),
        city: extra.city || 'casablanca',
        category: extra.shopCategory || 'fashion_women',
        whatsappNumber: extra.shopWhatsapp,
      };
      window.localStorage.setItem(PENDING_SELLER_DRAFT_KEY, JSON.stringify(draft));
      setPendingSellerDraft(draft);
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName.trim(),
          intended_role: roleChoice,
        },
      },
    });

    if (error) {
      window.localStorage.removeItem(PENDING_ROLE_KEY);
      window.localStorage.removeItem(PENDING_SELLER_DRAFT_KEY);
      return { error: error.message, needsEmailConfirmation: false };
    }

    const needsEmailConfirmation = !data.session;
    if (data.session?.user) {
      const userId = data.session.user.id;

      // Mettre à jour ville et WhatsApp privé acheteur si fournis
      if (extra?.city || extra?.whatsappPhone) {
        await supabase
          .from('profiles')
          .update({
            city: extra.city || null,
            whatsapp_phone: roleChoice === 'buyer' ? extra.whatsappPhone || null : null,
          })
          .eq('id', userId);
      }

      // Si vendeur avec boutique renseignée, créer la boutique immédiatement (déclenche promote_profile_to_seller)
      if (roleChoice === 'seller' && extra?.shopName && extra?.shopWhatsapp) {
        const { error: sellerErr } = await supabase.from('sellers').insert({
          user_id: userId,
          shop_name: extra.shopName.trim(),
          slug: slugifyShopName(extra.shopName.trim()),
          city: extra.city || 'casablanca',
          categories: [extra.shopCategory || 'fashion_women'],
          whatsapp_number: extra.shopWhatsapp,
          social_links: {},
          verified: false,
          is_suspended: false,
        });

        if (!sellerErr) {
          window.localStorage.removeItem(PENDING_ROLE_KEY);
          window.localStorage.removeItem(PENDING_SELLER_DRAFT_KEY);
        }
      }

      await loadAccountData(userId);
    }

    return { error: null, needsEmailConfirmation };
  };

  const signInWithGoogle = async (roleChoice: SignupRoleChoice) => {
    if (!supabase) return { error: 'Supabase non configuré' };
    window.localStorage.setItem(PENDING_ROLE_KEY, roleChoice);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      window.localStorage.removeItem(PENDING_ROLE_KEY);
      return { error: error.message };
    }
    return { error: null };
  };

  const signOut = async () => {
    if (!supabase) return;
    window.localStorage.removeItem(PENDING_ROLE_KEY);
    window.localStorage.removeItem(PENDING_SELLER_DRAFT_KEY);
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
        pendingSellerOnboarding,
        pendingSellerDraft,
        clearPendingSellerOnboarding,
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

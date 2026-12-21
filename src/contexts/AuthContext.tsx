import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchMyManagedStores } from '../services/storesService';
import type { Profile, Store } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  managedStores: Store[];
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isModerator: boolean;
  canModerate: boolean;
  refreshProfile: () => Promise<void>;
  refreshManagedStores: () => Promise<void>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; isStaff?: boolean }>;
  signInWithGoogle: (redirectToPath?: string) => Promise<{ error: string | null }>;
  signUp: (params: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    whatsapp?: string;
    emailUpdatesEnabled?: boolean;
  }) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  resendVerificationEmail: (email: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  changePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [managedStores, setManagedStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*, region:regions(*)')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  const refreshManagedStores = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setManagedStores([]);
      return;
    }
    try {
      const list = await fetchMyManagedStores(user.id);
      setManagedStores(list);
    } catch {
      setManagedStores([]);
    }
  }, [user?.id]);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await fetchProfile(user.id);
    }
  }, [user?.id, fetchProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        Promise.all([
          fetchProfile(data.session.user.id),
          fetchMyManagedStores(data.session.user.id)
            .then((stores) => {
              if (mounted) setManagedStores(stores);
            })
            .catch(() => {}),
        ]).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          fetchProfile(nextSession.user.id);
          fetchMyManagedStores(nextSession.user.id)
            .then((stores) => {
              if (mounted) setManagedStores(stores);
            })
            .catch(() => {});
        } else {
          setProfile(null);
          setManagedStores([]);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return {
        error: 'يرجى إعداد بيانات الاتصال بقاعدة بيانات Supabase في ملف .env أولاً.',
      };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return { error: error.message };

    let isStaff = false;
    if (data.user?.id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role, is_banned')
        .eq('id', data.user.id)
        .maybeSingle();
      isStaff = Boolean(
        prof &&
          !prof.is_banned &&
          (prof.role === 'super_admin' ||
            prof.role === 'admin' ||
            prof.role === 'moderator')
      );
    }
    return { error: null, isStaff };
  };

  const signInWithGoogle = async (redirectToPath = '/dashboard') => {
    if (!isSupabaseConfigured) {
      return {
        error: 'يرجى إعداد بيانات الاتصال بقاعدة بيانات Supabase أولاً.',
      };
    }
    const safePath = redirectToPath.startsWith('/') ? redirectToPath : '/dashboard';
    // Route back through /auth?oauth=1 so Platform Manager is auto-routed to /admin
    const nextUrl = `${window.location.origin}/auth?oauth=1&next=${encodeURIComponent(safePath)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: nextUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    return { error: error ? error.message : null };
  };

  const signUp = async (params: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    whatsapp?: string;
    emailUpdatesEnabled?: boolean;
  }) => {
    if (!isSupabaseConfigured) {
      return {
        error: 'يرجى إعداد بيانات الاتصال بقاعدة بيانات Supabase في ملف .env أولاً.',
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth?verified=1`,
        data: {
          full_name: params.fullName,
          phone: params.phone,
          whatsapp: params.whatsapp || params.phone,
          email_updates_enabled: params.emailUpdatesEnabled ?? true,
        },
      },
    });
    if (error) return { error: error.message };
    return {
      error: null,
      needsConfirmation: Boolean(data.user && !data.session),
    };
  };

  const resendVerificationEmail = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'قاعدة بيانات Supabase غير مهيأة بعد.' };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth?verified=1`,
      },
    });
    return { error: error ? error.message : null };
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'قاعدة بيانات Supabase غير مهيأة بعد.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/dashboard?tab=profile`,
    });
    return { error: error ? error.message : null };
  };

  const changePassword = async (newPassword: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'قاعدة بيانات Supabase غير مهيأة بعد.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setProfile(null);
    setManagedStores([]);
    setSession(null);
    setUser(null);
  };

  const updateProfile = async (patch: Partial<Profile>) => {
    if (!user?.id) return { error: 'يجب تسجيل الدخول أولاً' };
    const updateData: Record<string, unknown> = {};
    if (patch.full_name !== undefined) updateData.full_name = patch.full_name;
    if (patch.phone !== undefined) updateData.phone = patch.phone;
    if (patch.whatsapp !== undefined) updateData.whatsapp = patch.whatsapp;
    if (patch.bio !== undefined) updateData.bio = patch.bio;
    if (patch.region_id !== undefined) updateData.region_id = patch.region_id;
    if (patch.avatar_url !== undefined) updateData.avatar_url = patch.avatar_url;
    if (patch.account_type !== undefined)
      updateData.account_type = patch.account_type;

    const { error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id);

    if (!error) {
      await fetchProfile(user.id);
    }
    return { error: error ? error.message : null };
  };

  const isActiveUser = Boolean(profile && !profile.is_banned);
  const isSuperAdmin = Boolean(
    isActiveUser && (profile?.role === 'super_admin' || profile?.role === 'admin')
  );
  const isModerator = Boolean(isActiveUser && profile?.role === 'moderator');
  const canModerate = isSuperAdmin || isModerator;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        managedStores,
        loading,
        isAdmin: isSuperAdmin,
        isSuperAdmin,
        isModerator,
        canModerate,
        refreshProfile,
        refreshManagedStores,
        signIn,
        signInWithGoogle,
        signUp,
        resendVerificationEmail,
        resetPassword,
        changePassword,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

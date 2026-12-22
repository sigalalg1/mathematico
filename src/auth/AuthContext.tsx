import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { AuthContext, type AuthContextValue, type AuthResult } from './authContextValue';
import { buildConsentMetadata } from '../legal/consent';
import { clearUserMockExamHistory } from '../tracking/decimalExamPrepStore';
import type { User } from '@supabase/supabase-js';
import { googleConsentAction, rememberGoogleConsent, takeGoogleConsent } from './googleConsent';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(Boolean(supabase));
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [googleConsentMissing, setGoogleConsentMissing] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;

    // A user back from Google: record the consent given before leaving, or sign out a new account that has none.
    // Deferred: Supabase must not be called from inside its own auth callback.
    const checkGoogleConsent = (arrived: User | null) => {
      if (!arrived) return;
      const action = googleConsentAction(arrived, takeGoogleConsent());
      if (action === 'none') return;
      setTimeout(() => {
        if (action === 'record') {
          void client.auth.updateUser({ data: buildConsentMetadata() }).catch(() => undefined);
          return;
        }
        setGoogleConsentMissing(true);
        setUser(null);
        void client.auth.signOut().catch(() => undefined);
      }, 0);
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        checkGoogleConsent(data.session?.user ?? null);
      })
      .catch(() => {
        // Unreachable/misconfigured backend — stay a guest instead of crashing.
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'SIGNED_IN') checkGoogleConsent(session?.user ?? null);
      // A session event also means the initial check is settled.
      setIsInitializing(false);
      // Fired when the student follows the emailed reset link — the session is
      // valid but only for setting a new password, not general sign-in.
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setIsPasswordRecovery(false);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    try {
      // The form only submits after the parent/guardian consent box is checked;
      // the agreed version and time are kept in the user's metadata.
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: buildConsentMetadata() },
      });
      if (error) return { error: error.message };
      // Supabase returns a session immediately only when email confirmation is off.
      return { error: null, needsEmailConfirmation: data.session === null };
    } catch {
      return { error: 'unexpected' };
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error?.message ?? null };
    } catch {
      return { error: 'unexpected' };
    }
  }, []);

  const signInWithGoogle = useCallback(async (consented: boolean): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    setGoogleConsentMissing(false);
    if (consented) rememberGoogleConsent();
    try {
      // Leaves for Google; Supabase brings the user back to the account page with a session.
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/account` },
      });
      return { error: error?.message ?? null };
    } catch {
      return { error: 'unexpected' };
    }
  }, []);

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return { error: null };
    try {
      const { error } = await supabase.auth.signOut();
      // Even when the server rejects (expired/unknown session) the student must
      // end up signed out locally rather than stuck in a half-signed-in state.
      setUser(null);
      setIsPasswordRecovery(false);
      return { error: error?.message ?? null };
    } catch {
      setUser(null);
      setIsPasswordRecovery(false);
      return { error: 'unexpected' };
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    try {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return { error: 'deleteFailed' };
    } catch {
      return { error: 'deleteFailed' };
    }
    // The account is gone server-side; clear what this browser kept for it.
    const deletedId = user?.id;
    if (deletedId) clearUserMockExamHistory(deletedId);
    try {
      await supabase.auth.signOut();
    } catch {
      // The session is already invalid; local sign-out below is what matters.
    }
    setUser(null);
    setIsPasswordRecovery(false);
    return { error: null };
  }, [user?.id]);

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error: error?.message ?? null };
    } catch {
      return { error: 'unexpected' };
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'unavailable' };
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { error: error.message };
      // The dedicated reset-password page tracks its own "done" state, so it's
      // safe to leave recovery mode now rather than sticking for the rest of
      // the browser session.
      setIsPasswordRecovery(false);
      return { error: null };
    } catch {
      return { error: 'unexpected' };
    }
  }, []);

  const value: AuthContextValue = useMemo(
    () => ({
      status: user ? 'authenticated' : 'guest',
      user,
      isInitializing,
      isConfigured: Boolean(supabase),
      isPasswordRecovery,
      signUp,
      signIn,
      signInWithGoogle,
      googleConsentMissing,
      signOut,
      deleteAccount,
      resetPassword,
      updatePassword,
    }),
    [user, isInitializing, isPasswordRecovery, signUp, signIn, signInWithGoogle, googleConsentMissing, signOut, deleteAccount, resetPassword, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

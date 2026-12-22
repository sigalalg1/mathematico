import type { User } from '@supabase/supabase-js';

/*
 * Google sign-in and the parent/guardian consent.
 *
 * A password account is only created after the consent box is checked, and the agreed version is kept in the user's
 * metadata. Google sign-in leaves the page, so the consent given on the sign-up tab is remembered for this tab
 * (sessionStorage) until Google sends the user back; then it is written to the new account. A Google account that
 * comes back with no consent on record and none given (for example someone new who pressed Google on the sign-in
 * tab) is signed out again and asked to sign up with the box checked.
 */

export const GOOGLE_CONSENT_PENDING_KEY = 'mathematico-google-consent-pending';

/** Remembers, for this tab, that the consent box was checked before leaving for Google. */
export function rememberGoogleConsent(storage: Pick<Storage, 'setItem'> = sessionStorage): void {
  try {
    storage.setItem(GOOGLE_CONSENT_PENDING_KEY, '1');
  } catch {
    // Storage blocked: the user is asked again on return.
  }
}

/** Reads and clears the remembered consent. */
export function takeGoogleConsent(storage: Pick<Storage, 'getItem' | 'removeItem'> = sessionStorage): boolean {
  try {
    const given = storage.getItem(GOOGLE_CONSENT_PENDING_KEY) === '1';
    storage.removeItem(GOOGLE_CONSENT_PENDING_KEY);
    return given;
  } catch {
    return false;
  }
}

/** True when the user signed in through Google. */
export function isGoogleUser(user: Pick<User, 'app_metadata' | 'identities'>): boolean {
  if (user.app_metadata?.provider === 'google') return true;
  return Boolean(user.identities?.some((identity) => identity.provider === 'google'));
}

/** True when the account has an agreed consent version on record. */
export function hasConsent(user: Pick<User, 'user_metadata'>): boolean {
  return typeof user.user_metadata?.consent_version === 'string' && user.user_metadata.consent_version.length > 0;
}

export type GoogleConsentAction = 'none' | 'record' | 'reject';

/** What to do with a user who just arrived: nothing, record the consent given before Google, or sign them out. */
export function googleConsentAction(user: Pick<User, 'app_metadata' | 'identities' | 'user_metadata'>, consentGiven: boolean): GoogleConsentAction {
  if (!isGoogleUser(user) || hasConsent(user)) return 'none';
  return consentGiven ? 'record' : 'reject';
}

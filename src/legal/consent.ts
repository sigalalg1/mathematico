/**
 * Version label of the Terms of Use / Privacy Policy text a parent or guardian
 * agrees to at sign-up. Bump it whenever the legal text changes materially.
 */
export const CONSENT_VERSION = '2026-12-draft';

export function buildConsentMetadata(now: Date = new Date()): { consent_version: string; consent_at: string } {
  return { consent_version: CONSENT_VERSION, consent_at: now.toISOString() };
}

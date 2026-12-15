import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Mascot } from './Mascot';

export type PrimaryAuthKind = 'signIn' | 'signUp' | 'forgot' | 'reset';

const KEYS: Record<PrimaryAuthKind, { heading: string; lead: string | null }> = {
  signIn: { heading: 'primary.auth.signInHeading', lead: 'primary.auth.signInLead' },
  signUp: { heading: 'primary.auth.signUpHeading', lead: 'primary.auth.signUpLead' },
  forgot: { heading: 'primary.auth.forgotHeading', lead: 'primary.auth.forgotLead' },
  reset: { heading: 'primary.auth.resetHeading', lead: null },
};

/**
 * The welcoming side card of the primary (חשבוניקס) account screens: mascot, a
 * short friendly heading and the reasons to sign in. Purely presentational;
 * the real form stays in the page next to it.
 */
export function PrimaryAuthHero({ kind }: { kind: PrimaryAuthKind }) {
  const { t } = useTranslation();
  const keys = KEYS[kind];
  return (
    <aside className="cx-auth-hero" data-testid="auth-hero">
      <Mascot pose="happy" className="cx-auth-mascot" title={t('primary.auth.mascotAlt')} />
      <h2 className="cx-auth-heading">{t(keys.heading)}</h2>
      {keys.lead && <p className="cx-auth-lead">{t(keys.lead)}</p>}
      <ul className="cx-auth-perks">
        <li>{t('primary.auth.perkSave')}</li>
        <li>{t('primary.auth.perkShort')}</li>
        <li>{t('primary.auth.perkGuest')}</li>
      </ul>
    </aside>
  );
}

/** Two-column wrapper in a primary build; a no-op fragment everywhere else. */
export function PrimaryAuthShell({ primary, kind, children }: { primary: boolean; kind: PrimaryAuthKind; children: ReactNode }) {
  if (!primary) return <>{children}</>;
  return (
    <div className="cx-auth">
      <PrimaryAuthHero kind={kind} />
      <div className="cx-auth-form">{children}</div>
    </div>
  );
}

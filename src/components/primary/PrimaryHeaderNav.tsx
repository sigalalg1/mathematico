import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PersonIcon, TrophyIcon } from '../icons';
import { useAuth } from '../../auth/useAuth';
import { useProfileSettings } from '../../profile/useProfileSettings';

/**
 * Primary (חשבוניקס) inner-page navigation, as in the owner's prototype: home, practise by topic, test prep and
 * my achievements (the progress screen). Plain text tabs; the page shell hides the bar on the home screen.
 */
export function PrimaryHeaderNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const tabs = [
    { id: 'home', to: '/home', active: pathname === '/home' },
    { id: 'topics', to: '/topics', active: pathname.startsWith('/topics') || pathname.startsWith('/start') || pathname.startsWith('/grade') },
    { id: 'exam', to: '/exam', active: pathname.startsWith('/exam') },
  ];

  return (
    <nav className="cx-nav" aria-label={t('primary.tabs.label')}>
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          className={`cx-nav-link header-nav-link${tab.active ? ' is-active' : ''}`}
          to={tab.to}
          aria-current={tab.active ? 'page' : undefined}
          data-testid={`nav-${tab.id}`}
        >
          <span className="header-nav-link-label">{t(`primary.tabs.${tab.id}`)}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Prototype "profile" chip, but for the signed-in user or this device (no child switching). Links to /profile. */
export function PrimaryUserChip() {
  const { t } = useTranslation();
  const { nickname } = useProfileSettings();
  const initial = Array.from(nickname)[0];
  const label = nickname ? t('primary.chip.profileLabelNamed', { name: nickname }) : t('primary.chip.profileLabel');

  return (
    <NavLink className="cx-user-chip" to="/profile" aria-label={label} data-testid="user-chip">
      <span className="cx-user-avatar" aria-hidden="true">
        {initial ? initial : <PersonIcon />}
      </span>
      <span className="cx-user-name">{nickname || t('primary.chip.guestName')}</span>
    </NavLink>
  );
}

/** Trophy button next to the profile chip: opens the achievements (progress) screen. */
export function PrimaryTrophyLink() {
  const { t } = useTranslation();
  return (
    <NavLink className="cx-trophy-link" to="/activity" aria-label={t('primary.tabs.achievements')} title={t('primary.tabs.achievements')} data-testid="trophy-link">
      <TrophyIcon />
      <span className="cx-trophy-label">{t('primary.tabs.achievements')}</span>
    </NavLink>
  );
}

/** Visible "Sign in" link for guests (only when accounts exist); signed-in users get the chip alone, no extra header clutter. */
export function PrimarySignInLink() {
  const { t } = useTranslation();
  const { user, isConfigured } = useAuth();
  if (user || !isConfigured) return null;
  return (
    <Link className="cx-signin-link" to="/account" data-testid="header-signin">
      {t('auth.signIn')}
    </Link>
  );
}

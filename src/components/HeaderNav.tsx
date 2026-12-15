import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { getActiveBand } from '../bands/bands';
import { InstallAppAction } from './InstallAppAction';
import { GridGlyph, PersonIcon, ProgressIcon } from './icons';
import './HeaderNav.css';

export function HeaderNav() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isPrimary = getActiveBand() === 'primary';
  // Primary (חשבוניקס): a "my topics" tab that also stays active inside a grade/topic.
  const topicsActive = pathname.startsWith('/start') || pathname.startsWith('/grade');

  return (
    <nav className="header-nav" aria-label={t('nav.accountNavLabel')}>
      <InstallAppAction />
      {isPrimary && (
        <Link
          className={`header-nav-link${topicsActive ? ' is-active' : ''}`}
          to="/start"
          aria-current={topicsActive ? 'page' : undefined}
          data-testid="nav-topics"
        >
          <GridGlyph className="header-nav-icon" />
          <span className="header-nav-link-label">{t('primary.nav.topics')}</span>
        </Link>
      )}
      <NavLink className="header-nav-link" to="/activity">
        <ProgressIcon className="header-nav-icon" />
        <span className="header-nav-link-label">{t(isPrimary ? 'primary.nav.progress' : 'activity.navLabel')}</span>
      </NavLink>
      <NavLink className="header-nav-link" to="/account">
        <PersonIcon className="header-nav-icon" />
        <span className="header-nav-link-label">{user ? t('auth.account') : t('auth.signIn')}</span>
      </NavLink>
    </nav>
  );
}

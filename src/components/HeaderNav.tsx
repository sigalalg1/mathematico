import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { getActiveBand } from '../bands/bands';
import { InstallAppAction } from './InstallAppAction';
import { PersonIcon, ProgressIcon } from './icons';
import { PrimaryHeaderNav } from './primary/PrimaryHeaderNav';
import './HeaderNav.css';

export function HeaderNav() {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Primary (חשבוניקס) has its own prototype-aligned navigation; the profile chip is rendered by PageLayout.
  if (getActiveBand() === 'primary') return <PrimaryHeaderNav />;

  return (
    <nav className="header-nav" aria-label={t('nav.accountNavLabel')}>
      <InstallAppAction />
      <NavLink className="header-nav-link" to="/activity">
        <ProgressIcon className="header-nav-icon" />
        <span className="header-nav-link-label">{t('activity.navLabel')}</span>
      </NavLink>
      <NavLink className="header-nav-link" to="/account">
        <PersonIcon className="header-nav-icon" />
        <span className="header-nav-link-label">{user ? t('auth.account') : t('auth.signIn')}</span>
      </NavLink>
    </nav>
  );
}

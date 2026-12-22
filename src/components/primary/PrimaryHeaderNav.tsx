import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrophyIcon } from '../icons';
import { useAuth } from '../../auth/useAuth';
import { useFox } from '../../wardrobe/useFox';
import { balanceOf } from '../../wardrobe/foxStore';
import { TokenJar } from '../../wardrobe/tokenArt';
import { ProfileMenu } from './ProfileMenu';
import '../../wardrobe/wardrobe.css';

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

/** The token balance, next to the trophy: opens "my fox" (accessories and dances). */
export function PrimaryFoxTokens() {
  const { t } = useTranslation();
  const fox = useFox();
  const tokens = balanceOf(fox.state);
  const label = `${t('myFox.balanceLabel', { tokens: t('myFox.tokens', { count: tokens }) })}. ${t('myFox.homeLink')}`;
  return (
    <NavLink className="cx-fox-tokens" to="/activity?tab=fox" aria-label={label} title={label} data-testid="header-fox-tokens">
      <TokenJar height={24} />
      <span className="cx-fox-tokens-count" data-testid="header-token-count">
        {tokens}
      </span>
    </NavLink>
  );
}

/** One pill left of the trophy: my fox and name (to the profile), then the token jar and balance (to my fox). */
export function PrimaryMeChip() {
  return (
    <div className="cx-me" data-testid="header-me">
      <ProfileMenu />
      <span className="cx-me-divider" aria-hidden="true" />
      <PrimaryFoxTokens />
    </div>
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

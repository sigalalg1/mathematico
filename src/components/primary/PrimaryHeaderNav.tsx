import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InstallAppAction } from '../InstallAppAction';
import { GridGlyph, PersonIcon } from '../icons';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { ChecklistGlyph, HomeGlyph, SparkGlyph } from './proto/protoIcons';

/** A tab whose screen is not built yet: not a link, announced as unavailable, with a visible "soon" tag. */
function SoonTab({ label, soonLabel, testId, children }: { label: string; soonLabel: string; testId: string; children: ReactNode }) {
  return (
    <span className="header-nav-link is-soon" aria-disabled="true" data-testid={testId}>
      {children}
      <span className="header-nav-link-text">
        <span className="header-nav-link-label">{label}</span>
        <span className="header-nav-soon-tag">{soonLabel}</span>
      </span>
    </span>
  );
}

/**
 * Primary (חשבוניקס) main navigation, aligned with the prototype: home, practise
 * by topic, test prep, my practice. "My practice" has no working screen yet, so
 * it is shown disabled with a "soon" tag (see docs/primary-design/prototype-mapping.md).
 */
export function PrimaryHeaderNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const topicsActive = pathname.startsWith('/topics') || pathname.startsWith('/start') || pathname.startsWith('/grade');
  const homeActive = pathname === '/home';
  const examActive = pathname.startsWith('/exam');
  const soon = t('primary.tabs.soon');

  return (
    <nav className="header-nav" aria-label={t('primary.tabs.label')}>
      <InstallAppAction />
      <Link
        className={`header-nav-link${homeActive ? ' is-active' : ''}`}
        to="/home"
        aria-current={homeActive ? 'page' : undefined}
        data-testid="nav-home"
      >
        <HomeGlyph className="header-nav-icon" />
        <span className="header-nav-link-label">{t('primary.tabs.home')}</span>
      </Link>
      <Link
        className={`header-nav-link${topicsActive ? ' is-active' : ''}`}
        to="/topics"
        aria-current={topicsActive ? 'page' : undefined}
        data-testid="nav-topics"
      >
        <GridGlyph className="header-nav-icon" />
        <span className="header-nav-link-label">{t('primary.tabs.topics')}</span>
      </Link>
      <Link
        className={`header-nav-link${examActive ? ' is-active' : ''}`}
        to="/exam"
        aria-current={examActive ? 'page' : undefined}
        data-testid="nav-exam"
      >
        <ChecklistGlyph className="header-nav-icon" />
        <span className="header-nav-link-label">{t('primary.tabs.exam')}</span>
      </Link>
      <SoonTab label={t('primary.tabs.personal')} soonLabel={soon} testId="nav-personal">
        <SparkGlyph className="header-nav-icon" />
      </SoonTab>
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

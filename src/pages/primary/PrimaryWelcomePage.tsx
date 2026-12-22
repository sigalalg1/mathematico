import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheshbonixLogo } from '../../components/primary/CheshbonixLogo';
import { MascotHero } from '../../components/primary/Mascot';
import { ArrowIcon, BarsIcon, BoltIcon, BulbIcon, CalendarIcon, CompassIcon, PeopleIcon } from '../../components/primary/PrimaryIcons';
import { InstallAppAction } from '../../components/InstallAppAction';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { LegalLinks } from '../../components/LegalLinks';
import { findGame } from '../../data/games';
import { useLastSession } from '../useLastSession';
import './PrimaryWelcomePage.css';

/**
 * Welcome screen of the primary app (חשבוניקס). Both entry paths are shown:
 * "start practising" is real and leads to grade -> topic selection; the skills
 * check ("what do I already know?") is not implemented yet, so it is rendered
 * as an unavailable card with a "coming soon" tag rather than as a live link.
 */
export function PrimaryWelcomePage() {
  const { t } = useTranslation();
  const lastSession = useLastSession();
  const lastGame = lastSession ? findGame(lastSession.gameId) : undefined;

  return (
    <div className="cx-welcome">
      <header className="cx-welcome-bar">
        <Link className="cx-welcome-logo" to="/" aria-label={t('app.homeLabel')}>
          <CheshbonixLogo size="lg" />
        </Link>
        <div className="cx-welcome-tools">
          <InstallAppAction />
          <LanguageSwitcher short />
          <Link className="cx-parents-btn" to="/account">
            <PeopleIcon className="cx-parents-icon" />
            <span>{t('primary.welcome.parentsEntry')}</span>
          </Link>
        </div>
      </header>

      <main className="cx-welcome-main">
        <div className="cx-welcome-copy">
          <h1 className="cx-hero-title">
            <span>{t('primary.welcome.headlineA')}</span>{' '}
            <span>
              {t('primary.welcome.headlineB')} <span className="cx-underline">{t('primary.welcome.headlineEmphasis')}</span>
            </span>
          </h1>
          <p className="cx-hero-sub">{t('primary.welcome.subtitle')}</p>

          <nav className="cx-paths" aria-label={t('primary.start.title')}>
            <Link className="cx-path cx-path-primary" to="/home" data-testid="path-start">
              <BoltIcon className="cx-path-icon" />
              <span className="cx-path-text">
                <span className="cx-path-title">{t('primary.welcome.startTitle')}</span>
                <span className="cx-path-body">{t('primary.welcome.startBody')}</span>
              </span>
              <ArrowIcon className="cx-arrow cx-path-arrow" />
            </Link>

            <div className="cx-path cx-path-outline is-unavailable" aria-disabled="true" data-testid="path-skills">
              <CompassIcon className="cx-path-icon" />
              <span className="cx-path-text">
                <span className="cx-path-title">{t('primary.welcome.knowTitle')}</span>
                <span className="cx-path-body">{t('primary.welcome.knowBody')}</span>
              </span>
              <span className="cx-tag cx-tag-orange">{t('primary.welcome.knowSoon')}</span>
            </div>
          </nav>

          {lastGame?.path && (
            <Link className="cx-continue" to={lastGame.path}>
              {t('primary.welcome.continueFrom', { name: t(lastGame.nameKey) })}
            </Link>
          )}

          <p className="cx-scope-line">
            <span>{t('primary.welcome.gradesLine')}</span>
            <span className="cx-dot" aria-hidden="true" />
            <span>{t('primary.welcome.paceLine')}</span>
          </p>
        </div>

        <div className="cx-welcome-art">
          <MascotHero title={t('primary.welcome.mascotAlt')} className="cx-hero-art" />
        </div>
      </main>

      <section className="cx-features" aria-label={t('primary.welcome.featuresLabel')}>
        <div className="cx-feature">
          <CalendarIcon className="cx-feature-icon" />
          <span>{t('primary.welcome.featureDaily')}</span>
        </div>
        <div className="cx-feature">
          <BarsIcon className="cx-feature-icon" />
          <span>{t('primary.welcome.featurePersonal')}</span>
        </div>
        <div className="cx-feature">
          <BulbIcon className="cx-feature-icon" />
          <span>{t('primary.welcome.featureMistakes')}</span>
        </div>
      </section>

      <footer className="cx-welcome-foot">
        <p>
          {t('primary.welcome.newHere')}{' '}
          <Link className="cx-text-link" to="/account?mode=signUp">
            {t('primary.welcome.createFamily')}
          </Link>
        </p>
        <LegalLinks />
      </footer>
    </div>
  );
}

import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { BANDS, bandForGrade } from './bands';

/**
 * Shown when a URL points at a grade that belongs to the other app (for example
 * a Grade 7 link opened in the primary app). The link target is a placeholder
 * from src/bands/bands.ts until the real subdomains exist.
 */
export function OtherAppPage({ grade }: { grade: number }) {
  const { t, i18n } = useTranslation();
  const band = bandForGrade(grade);
  if (!band) return null;
  const config = BANDS[band];
  const appName = i18n.language.startsWith('en') ? config.names.en : config.names.he;

  return (
    <PageLayout title={t('bands.otherAppTitle')} backTo="/" backLabel={t('nav.allGrades')}>
      <div className="section" data-testid="other-app-page">
        <p>{t('bands.otherAppBody', { grade, appName })}</p>
        <a className="btn btn-primary" href={config.otherAppUrl}>
          {t('bands.otherAppLink', { appName })}
        </a>
      </div>
    </PageLayout>
  );
}

/** Catch-all used only when a band is active: other-app grade routes get the notice, anything else goes home. */
export function BandNotFound() {
  const { pathname } = useLocation();
  const match = /^\/grade\/(\d+)(?:\/|$)/.exec(pathname);
  const grade = match ? Number(match[1]) : NaN;
  if (Number.isFinite(grade) && bandForGrade(grade)) return <OtherAppPage grade={grade} />;
  return <Navigate to="/" replace />;
}

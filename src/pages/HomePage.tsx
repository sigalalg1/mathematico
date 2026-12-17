import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { Card } from '../components/Card';
import { TrainingGlyphs } from '../components/TrainingGlyphs';
import { LegalLinks } from '../components/LegalLinks';
import { getGrades } from '../data/grades';
import { findGame, gameNameKey } from '../data/games';
import { getActiveBand } from '../bands/bands';
import { useLastSession } from './useLastSession';
import { RouteFallback } from '../routes/RouteFallback';
import './HomePage.css';

// Lazy: the middle band never downloads the primary home screen.
const PrimaryHomePage = lazy(() => import('./primary/PrimaryHomePage').then((m) => ({ default: m.PrimaryHomePage })));

export function HomePage() {
  // Primary band (חשבוניקס): the landing page is the one prototype home (also served at /home); grade selection lives at /start.
  if (getActiveBand() === 'primary') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PrimaryHomePage />
      </Suspense>
    );
  }
  return <FullHomePage />;
}

function FullHomePage() {
  const { t } = useTranslation();
  const lastSession = useLastSession();
  const lastGame = lastSession ? findGame(lastSession.gameId) : undefined;
  const enabledGrades = getGrades().filter((grade) => grade.enabled);
  const startPath = lastGame?.path ?? (enabledGrades[0] ? `/grade/${enabledGrades[0].id}` : '/');

  return (
    <PageLayout title={t('app.title')} brandTitle>
      <div className="home">
        <p className="eyebrow home-phrase">{t('app.brandPhrase')}</p>
        <TrainingGlyphs />

        <Link className="btn btn-primary btn-cta" to={startPath}>
          {lastGame ? t('app.continueTraining') : t('app.startTraining')}
          <span className="btn-arrow" aria-hidden="true">
            →
          </span>
        </Link>

        {lastSession && lastGame?.path && (
          <section className="section" aria-labelledby="home-continue">
            <h2 className="section-label" id="home-continue">
              {t('app.continueTraining')}
            </h2>
            <div className="row-list">
              <Card
                layout="row"
                title={t(gameNameKey(lastGame))}
                description={t('app.lastResult', {
                  correct: lastSession.correctCount,
                  total: lastSession.questionsCount,
                })}
                icon={lastGame.icon}
                to={lastGame.path}
              />
            </div>
          </section>
        )}

        <section className="section" aria-labelledby="home-grades">
          <h2 className="section-label" id="home-grades">
            {t('app.chooseGrade')}
          </h2>
          <div className="card-grid">
            {enabledGrades.map((grade, index) => (
              <Card
                key={grade.id}
                title={t(`grades.${grade.id}`)}
                icon="🎓"
                accent={index % 2 === 0 ? 'mint' : 'purple'}
                to={`/grade/${grade.id}`}
              />
            ))}
          </div>
        </section>

        <LegalLinks />
      </div>
    </PageLayout>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { Card } from '../components/Card';
import { signedNumbersGames, signedNumbersSections } from '../data/games';
import { useAuth } from '../auth/useAuth';
import { getActivityHistory } from '../tracking/activityTracker';
import type { Game } from '../types';
import './SignedNumbersPage.css';

export function SignedNumbersPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completedGameIds, setCompletedGameIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    getActivityHistory(user?.id ?? null)
      .then((sessions) => {
        if (cancelled) return;
        setCompletedGameIds(new Set(sessions.map((session) => session.gameId)));
      })
      .catch(() => {
        // Status badges are a nice-to-have; never let this block the page.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <PageLayout
      title={t('signedNumbersPage.title')}
      subtitle={t('signedNumbersPage.subtitle')}
      context={t('grades.7')}
      backTo="/grade/7"
      backLabel={t('nav.grade7Topics')}
    >
      {signedNumbersSections.map((section) => (
        <section key={section.id} className="signed-section" aria-labelledby={`signed-section-${section.id}`}>
          <h2 id={`signed-section-${section.id}`} className="signed-section-title">
            {t(`signedFoundation.nav.sections.${section.id}.title`)}
          </h2>
          <p className="signed-section-subtitle">{t(`signedFoundation.nav.sections.${section.id}.subtitle`)}</p>
          <div className="row-list">
            {section.gameIds
              .map((id) => signedNumbersGames.find((game) => game.id === id))
              .filter((game): game is Game => game !== undefined)
              .map((game) => (
                <Card
                  layout="row"
                  key={game.id}
                  title={t(game.nameKey)}
                  description={t(game.descriptionKey)}
                  icon={game.icon}
                  to={game.enabled ? game.path : undefined}
                  disabled={!game.enabled}
                  statusBadge={
                    game.enabled && completedGameIds.has(game.id) ? `✓ ${t('signedNumbersPage.completedBadge')}` : undefined
                  }
                />
              ))}
          </div>
        </section>
      ))}
    </PageLayout>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { Card } from '../../components/Card';
import { GEOMETRY4_UNITS, geometry4Games } from '../../data/games';
import { useAuth } from '../../auth/useAuth';
import { getActivityHistory } from '../../tracking/activityTracker';
import './Geometry4Page.css';

/** Grade 4 Geometry hub: five independent units, each with a lesson and a practice activity. */
export function Geometry4Page() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    getActivityHistory(user?.id ?? null)
      .then((sessions) => {
        if (!cancelled) setCompleted(new Set(sessions.map((session) => session.gameId)));
      })
      .catch(() => {
        // Badges are a nice-to-have; never block the page.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <PageLayout
      title={t('geometry4.hub.title')}
      subtitle={t('geometry4.hub.subtitle')}
      context={t('grades.4')}
      backTo="/grade/4"
      backLabel={t('nav.grade4Topics')}
    >
      <div className="geo4-hub">
        {GEOMETRY4_UNITS.map((unit) => {
          const games = geometry4Games.filter((game) => game.path?.startsWith(`/grade/4/geometry/${unit.slug}`));
          return (
            <section key={unit.id} className="geo4-hub-unit" aria-labelledby={`geo4-unit-${unit.id}`} data-testid={`geo4-unit-${unit.id}`}>
              <h2 className="geo4-hub-heading" id={`geo4-unit-${unit.id}`}>
                <span className="geo4-hub-icon" aria-hidden="true">{unit.icon}</span>
                {t(`geometry4.${unit.id}.title`)}
              </h2>
              <div className="row-list">
                {games.map((game) => (
                  <Card
                    layout="row"
                    key={game.id}
                    title={t(game.nameKey)}
                    description={t(game.descriptionKey)}
                    icon={game.icon}
                    to={game.enabled ? game.path : undefined}
                    disabled={!game.enabled}
                    statusBadge={game.enabled && completed.has(game.id) ? `✓ ${t('geometry4.hub.completedBadge')}` : undefined}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </PageLayout>
  );
}

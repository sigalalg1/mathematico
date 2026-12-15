import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { ActivityTile, ActivityTileGrid, PracticeBanner } from '../components/ActivityTileGrid';
import { toneForIndex } from '../components/activityTones';
import { useAuth } from '../auth/useAuth';
import { getActivityHistory } from '../tracking/activityTracker';
import { grade1LateTopicGames, findGrade1LateTopic } from './registry';

/** The activity list of one Grade 1 topic (A08, A09 or A10). */
export function Grade1LateHubPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const definition = findGrade1LateTopic(topicId);

  useEffect(() => {
    let cancelled = false;
    getActivityHistory(user?.id ?? null)
      .then((sessions) => {
        if (!cancelled) setCompleted(new Set(sessions.map((session) => session.gameId)));
      })
      .catch(() => {
        // Completed badges are a nice-to-have; never block the page.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!definition) return <Navigate to="/grade/1" replace />;
  const games = (grade1LateTopicGames[topicId] ?? []).filter((game): game is typeof game & { path: string } => game.enabled && Boolean(game.path));

  return (
    <PageLayout title={t(definition.titleKey)} subtitle={t(definition.introKey)} context={t('grades.1')} backTo="/grade/1" backLabel={t('grade1Late.common.backToTopics')}>
      <ActivityTileGrid>
        {games.map((game, index) => (
          <ActivityTile
            key={game.id}
            activityId={game.id}
            index={index + 1}
            tone={toneForIndex(index)}
            title={t(game.nameKey)}
            description={t(game.descriptionKey)}
            to={game.path}
            completedLabel={completed.has(game.id) ? `✓ ${t('grade1Late.common.completed')}` : undefined}
          />
        ))}
      </ActivityTileGrid>
      <PracticeBanner backTo="/grade/1" backLabel={t('grade1Late.common.backToTopics')} />
    </PageLayout>
  );
}

import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { ActivityTile, ActivityTileGrid, PracticeBanner } from '../../components/ActivityTileGrid';
import { toneForIndex } from '../../components/activityTones';
import { useAuth } from '../../auth/useAuth';
import { getActivityHistory } from '../../tracking/activityTracker';
import { findGrade2bTopic, grade2bTopicGames } from './registry';

/** The activity list of one Grade 2 multiplication/division topic, led by its short lesson. */
export function Grade2bHubPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const definition = findGrade2bTopic(topicId);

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

  if (!definition) return <Navigate to="/grade/2" replace />;
  const games = (grade2bTopicGames[topicId] ?? []).filter((game): game is typeof game & { path: string } => game.enabled && Boolean(game.path));

  return (
    <PageLayout title={t(definition.titleKey)} subtitle={t(definition.introKey)} context={t('grades.2')} backTo="/grade/2" backLabel={t('grade2b.common.backToTopics')}>
      <ActivityTileGrid>
        <ActivityTile
          key="lesson"
          activityId={`${definition.topic.id}Lesson`}
          index={1}
          tone={toneForIndex(0)}
          title={t(`grade2b.lesson.${definition.lesson}.tileTitle`)}
          description={t(`grade2b.lesson.${definition.lesson}.tileDescription`)}
          to={definition.lessonPath}
        />
        {games.map((game, index) => (
          <ActivityTile
            key={game.id}
            activityId={game.id}
            index={index + 2}
            tone={toneForIndex(index + 1)}
            title={t(game.nameKey)}
            description={t(game.descriptionKey)}
            to={game.path}
            completedLabel={completed.has(game.id) ? `✓ ${t('grade2b.common.completed')}` : undefined}
          />
        ))}
      </ActivityTileGrid>
      <PracticeBanner backTo="/grade/2" backLabel={t('grade2b.common.backToTopics')} />
    </PageLayout>
  );
}

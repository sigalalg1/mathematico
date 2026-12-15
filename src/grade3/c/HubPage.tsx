import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { ActivityTile, ActivityTileGrid, PracticeBanner } from '../../components/ActivityTileGrid';
import { toneForIndex } from '../../components/activityTones';
import { useAuth } from '../../auth/useAuth';
import { getActivityHistory } from '../../tracking/activityTracker';
import { findGrade3cTopic, grade3cTopicGames } from './registry';

/** The activity list of one Grade 3 part C topic, led by its short lesson. */
export function Grade3cHubPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const definition = findGrade3cTopic(topicId);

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

  if (!definition) return <Navigate to="/grade/3" replace />;
  const games = (grade3cTopicGames[topicId] ?? []).filter((game): game is typeof game & { path: string } => game.enabled && Boolean(game.path));

  return (
    <PageLayout title={t(definition.titleKey)} subtitle={t(definition.introKey)} context={t('grades.3')} backTo="/grade/3" backLabel={t('grade3c.common.backToTopics')}>
      <ActivityTileGrid>
        <ActivityTile
          key="lesson"
          activityId={`${definition.topic.id}Lesson`}
          index={1}
          tone={toneForIndex(0)}
          title={t(`grade3c.lesson.${definition.lesson}.tileTitle`)}
          description={t(`grade3c.lesson.${definition.lesson}.tileDescription`)}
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
            completedLabel={completed.has(game.id) ? `✓ ${t('grade3c.common.completed')}` : undefined}
          />
        ))}
      </ActivityTileGrid>
      <PracticeBanner backTo="/grade/3" backLabel={t('grade3c.common.backToTopics')} />
    </PageLayout>
  );
}

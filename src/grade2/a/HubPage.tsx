import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { ActivityTile, ActivityTileGrid, PracticeBanner } from '../../components/ActivityTileGrid';
import { toneForIndex } from '../../components/activityTones';
import { useAuth } from '../../auth/useAuth';
import { getActivityHistory } from '../../tracking/activityTracker';
import { findGrade2ATopic, grade2ATopicGames, lessonPath } from './registry';

/** The activity list of one Grade 2 base-arithmetic topic: the short lessons first, then the practice activities. */
export function Grade2AHubPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const definition = findGrade2ATopic(topicId);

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
  const games = (grade2ATopicGames[topicId] ?? []).filter((game): game is typeof game & { path: string } => game.enabled && Boolean(game.path));
  const lessonCount = definition.lessons.length;

  return (
    <PageLayout title={t(definition.titleKey)} subtitle={t(definition.introKey)} context={t('grades.2')} backTo="/grade/2" backLabel={t('grade2A.common.backToTopics')}>
      <ActivityTileGrid>
        {definition.lessons.map((lesson, index) => (
          <ActivityTile
            key={lesson.id}
            activityId={`g2Lesson-${lesson.id}`}
            index={index + 1}
            tone={toneForIndex(index)}
            title={t(`grade2A.lessons.${lesson.id}.tileTitle`)}
            description={t('grade2A.common.lessonDescription')}
            to={lessonPath(definition, lesson.id)}
          />
        ))}
        {games.map((game, index) => (
          <ActivityTile
            key={game.id}
            activityId={game.id}
            index={index + 1 + lessonCount}
            tone={toneForIndex(index + lessonCount)}
            title={t(game.nameKey)}
            description={t(game.descriptionKey)}
            to={game.path}
            completedLabel={completed.has(game.id) ? `✓ ${t('grade2A.common.completed')}` : undefined}
          />
        ))}
      </ActivityTileGrid>
      <PracticeBanner backTo="/grade/2" backLabel={t('grade2A.common.backToTopics')} />
    </PageLayout>
  );
}

import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE6_LINE_DENSITY_TOPICS } from './registry';

/** Routes of the Grade 6 lineDensity topics: a list page, `learn/:lessonId` lessons and `:activityId` practice per topic. */
export function grade6PackageRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade6LineDensityHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade6LineDensityActivityPage })));
  const LessonPage = lazy(() => import('./LessonPage').then((m) => ({ default: m.Grade6LineDensityLessonPage })));
  return GRADE6_LINE_DENSITY_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/learn/:lessonId`} path={`${topic.path}/learn/:lessonId`} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

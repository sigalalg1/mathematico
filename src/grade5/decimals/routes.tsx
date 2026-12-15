import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE5_DEC_TOPICS } from './registry';

/** Routes of the Grade 5 decimals and percent topics: a list page, `learn/:lessonId` lessons and `:activityId` practice per topic. Spread into the primary route table. */
export function grade5DecRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade5DecHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade5DecActivityPage })));
  const LessonPage = lazy(() => import('./LessonPage').then((m) => ({ default: m.Grade5DecLessonPage })));
  return GRADE5_DEC_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/learn/:lessonId`} path={`${topic.path}/learn/:lessonId`} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

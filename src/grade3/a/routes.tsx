import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE3_A_TOPICS } from './registry';

/** Routes of the Grade 3 place-value and add/subtract topics: a list page, `learn/:lessonId` lessons and `:activityId` practice per topic. Spread into the primary route table. */
export function grade3ARoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade3AHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade3AActivityPage })));
  const LessonPage = lazy(() => import('./LessonPage').then((m) => ({ default: m.Grade3ALessonPage })));
  return GRADE3_A_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/learn/:lessonId`} path={`${topic.path}/learn/:lessonId`} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

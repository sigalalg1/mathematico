import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE3B_TOPICS } from './registry';

/** Routes of the Grade 3 multiplication and division topics: a list page, a lesson page and an `:activityId` page per topic. Spread into the primary route table. */
export function grade3bRoutes() {
  const HubPage = lazy(() => import('./Grade3bHubPage').then((m) => ({ default: m.Grade3bHubPage })));
  const ActivityPage = lazy(() => import('./Grade3bActivityPage').then((m) => ({ default: m.Grade3bActivityPage })));
  const LessonPage = lazy(() => import('./Grade3bLessonPage').then((m) => ({ default: m.Grade3bLessonPage })));
  return GRADE3B_TOPICS.flatMap(({ topic, lessonPath }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={lessonPath} path={lessonPath} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

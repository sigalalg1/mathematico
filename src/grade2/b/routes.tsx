import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE2B_TOPICS } from './registry';

/** Routes of the Grade 2 multiplication and division topics: a list page, a lesson page and an `:activityId` page per topic. Spread into the primary route table. */
export function grade2bRoutes() {
  const HubPage = lazy(() => import('./Grade2bHubPage').then((m) => ({ default: m.Grade2bHubPage })));
  const ActivityPage = lazy(() => import('./Grade2bActivityPage').then((m) => ({ default: m.Grade2bActivityPage })));
  const LessonPage = lazy(() => import('./Grade2bLessonPage').then((m) => ({ default: m.Grade2bLessonPage })));
  return GRADE2B_TOPICS.flatMap(({ topic, lessonPath }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={lessonPath} path={lessonPath} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE3C_TOPICS } from './registry';

/** Routes of the Grade 3 part C topics: a list page, a lesson page and an `:activityId` page per topic. Spread into the primary route table. */
export function grade3cRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade3cHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade3cActivityPage })));
  const LessonPage = lazy(() => import('./LessonPage').then((m) => ({ default: m.Grade3cLessonPage })));
  return GRADE3C_TOPICS.flatMap(({ topic, lessonPath }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={lessonPath} path={lessonPath} element={<LessonPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE2BOOK8_TOPICS } from './registry';

/** Routes of the Grade 2 book 8 topics: a list page and an `:activityId` page per topic. */
export function grade2Book8Routes() {
  const HubPage = lazy(() => import('./Book8HubPage').then((m) => ({ default: m.Book8HubPage })));
  const ActivityPage = lazy(() => import('./Book8ActivityPage').then((m) => ({ default: m.Book8ActivityPage })));
  return GRADE2BOOK8_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE2BOOKS57_TOPICS } from './registry';

/** Routes of the Grade 2 books 5-7 topics: a list page and an `:activityId` page per topic. */
export function grade2Books57Routes() {
  const HubPage = lazy(() => import('./Books57HubPage').then((m) => ({ default: m.Books57HubPage })));
  const ActivityPage = lazy(() => import('./Books57ActivityPage').then((m) => ({ default: m.Books57ActivityPage })));
  return GRADE2BOOKS57_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

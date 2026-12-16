import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE5_NUMBERS_TOPICS } from './registry';

/** Routes of the Grade 5 natural-numbers topics: a list page and `:activityId` practice per topic. Spread into the primary route table. */
export function grade5NumbersRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade5NumbersHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade5NumbersActivityPage })));
  return GRADE5_NUMBERS_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

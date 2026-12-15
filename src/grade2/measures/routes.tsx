import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE2_MEASURES_TOPICS } from './registry';

/** Routes of the Grade 2 measures topics B11 and B14: one list page and one `:activityId` page per topic. Spread into the primary route table. */
export function grade2MeasuresRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade2MeasuresHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade2MeasuresActivityPage })));
  return GRADE2_MEASURES_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

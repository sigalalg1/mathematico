import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE1_LATE_TOPICS } from './registry';

/** Routes of the Grade 1 topics A08-A10: one list page and one `:activityId` page per topic. Spread into the primary route table. */
export function grade1LateRoutes() {
  const HubPage = lazy(() => import('./Grade1LateHubPage').then((m) => ({ default: m.Grade1LateHubPage })));
  const ActivityPage = lazy(() => import('./Grade1LateActivityPage').then((m) => ({ default: m.Grade1LateActivityPage })));
  return GRADE1_LATE_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

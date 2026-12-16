import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE1_BOOKS_TOPICS } from './registry';

/** Routes of the Grade 1 book-gap topics: a list page and one `:activityId` page per topic. Spread into the primary route table. */
export function grade1BooksRoutes() {
  const HubPage = lazy(() => import('./HubPage').then((m) => ({ default: m.Grade1BooksHubPage })));
  const ActivityPage = lazy(() => import('./ActivityPage').then((m) => ({ default: m.Grade1BooksActivityPage })));
  return GRADE1_BOOKS_TOPICS.flatMap(({ topic }) => [
    <Route key={topic.path} path={topic.path} element={<HubPage topicId={topic.id} />} />,
    <Route key={`${topic.path}/:activityId`} path={`${topic.path}/:activityId`} element={<ActivityPage topicId={topic.id} />} />,
  ]);
}

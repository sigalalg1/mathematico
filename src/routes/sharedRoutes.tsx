import { lazy } from 'react';
import { Route } from 'react-router-dom';

/** Band-independent routes inside the licensing gate. */
export function sharedRoutes() {
  const AccountPage = lazy(() => import('../pages/AccountPage').then((m) => ({ default: m.AccountPage })));
  const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
  const ActivityPage = lazy(() => import('../pages/ActivityPage').then((m) => ({ default: m.ActivityPage })));
  return [
    <Route key="/account" path="/account" element={<AccountPage />} />,
    <Route key="/reset-password" path="/reset-password" element={<ResetPasswordPage />} />,
    <Route key="/activity" path="/activity" element={<ActivityPage />} />,
  ];
}

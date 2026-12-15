import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useLockedActivity } from './access';
import { LockScreen } from './LockScreen';

/** Renders children when allowed, otherwise the "full version" screen. */
export function Gate({ allowed, backTo, children }: { allowed: boolean; backTo?: string; children: ReactNode }) {
  return allowed ? <>{children}</> : <LockScreen backTo={backTo} />;
}

/**
 * Layout route wrapped around every route in App: looks the current path up in
 * the activity registry and gates it. Paths that are not a registered activity
 * (home, grade and topic pages, account, ...) always pass through.
 */
export function LicensedRoutes() {
  const { pathname } = useLocation();
  const locked = useLockedActivity(pathname);
  return (
    <Gate allowed={!locked} backTo={locked?.topicPath}>
      <Outlet />
    </Gate>
  );
}

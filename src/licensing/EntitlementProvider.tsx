import { useContext, useEffect, useState, type ReactNode } from 'react';
import { AuthContext } from '../auth/authContextValue';
import { getEntitlementSource } from './entitlementSource';
import { FREE_PLAN, FULL_PLAN, type Plan } from './policy';
import { EntitlementContext, isLicensingOn } from './useEntitlement';

/**
 * Resolves the current Plan once for the whole app. Flag off: full plan, no
 * loading, no work. Flag on: guests are free; signed-in users ask the
 * (injectable) entitlement source and stay free until it answers or if it has
 * nothing for them. Uses the auth context directly so it also works without an
 * AuthProvider.
 */
export function EntitlementProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id ?? null;
  const on = isLicensingOn();
  const [loaded, setLoaded] = useState<{ userId: string; plan: Plan } | null>(null);

  useEffect(() => {
    if (!on || !userId) return;
    let cancelled = false;
    getEntitlementSource()(userId)
      .then((plan) => {
        if (!cancelled && plan) setLoaded({ userId, plan });
      })
      .catch(() => {
        // A failed lookup must never lock someone out of the free tier; stay on free.
      });
    return () => {
      cancelled = true;
    };
  }, [on, userId]);

  const plan: Plan = !on ? FULL_PLAN : userId && loaded?.userId === userId ? loaded.plan : FREE_PLAN;
  return <EntitlementContext.Provider value={plan}>{children}</EntitlementContext.Provider>;
}

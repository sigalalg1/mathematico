import { createContext, useContext } from 'react';
import { FREE_PLAN, FULL_PLAN, type Plan } from './policy';

/**
 * Licensing is OFF unless the build sets `VITE_LICENSING=on`. Off means every
 * visitor gets the full plan and the app behaves exactly as it did before.
 * Read at call time (not module load) so tests can stub the env.
 */
export function isLicensingOn(): boolean {
  return import.meta.env.VITE_LICENSING === 'on';
}

/** Provided by `EntitlementProvider`; absent in isolated component tests. */
export const EntitlementContext = createContext<Plan | null>(null);

/** The plan of whoever is using the app right now. */
export function useEntitlement(): Plan {
  const provided = useContext(EntitlementContext);
  if (provided) return provided;
  // No provider (isolated render): flag off is full, flag on is the guest plan.
  return isLicensingOn() ? FREE_PLAN : FULL_PLAN;
}

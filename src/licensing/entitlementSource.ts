import type { Plan } from './policy';

/**
 * Where a signed-in user's plan comes from. Stage 1 has no backend table, so
 * the default source knows nothing and the user stays on the free plan.
 *
 * TODO(stage 2): replace `defaultEntitlementSource` with a loader that reads
 * the user's row(s) from the Supabase `entitlements` table (RLS: own rows only),
 * maps status/valid_until/grades onto a `Plan`, and refreshes on sign-in and on
 * window focus. Nothing else in the app needs to change.
 */
export type EntitlementSource = (userId: string) => Promise<Plan | null>;

export const defaultEntitlementSource: EntitlementSource = async () => null;

let currentSource: EntitlementSource = defaultEntitlementSource;

export function getEntitlementSource(): EntitlementSource {
  return currentSource;
}

/** Lets tests (and, later, the real loader) supply a plan. Call with no argument to reset. */
export function setEntitlementSource(source?: EntitlementSource): void {
  currentSource = source ?? defaultEntitlementSource;
}

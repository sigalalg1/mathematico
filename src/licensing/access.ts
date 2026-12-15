import { getActivityLicenseInfo, type ActivityLicenseInfo } from './activityRegistry';
import { canOpenActivity, canUseDifficulty } from './policy';
import { useEntitlement } from './useEntitlement';

/** Licence info for a route when the current plan may NOT open it; undefined when open or not licensed content. */
export function useLockedActivity(path: string | undefined): ActivityLicenseInfo | undefined {
  const plan = useEntitlement();
  if (!path) return undefined;
  const info = getActivityLicenseInfo(path);
  if (!info) return undefined;
  const allowed = canOpenActivity(info.index, plan, { free: info.free, grade: info.gradeId });
  return allowed ? undefined : info;
}

/** Returns a predicate: is this difficulty locked for the current plan? */
export function useIsDifficultyLocked(): (difficultyId: string) => boolean {
  const plan = useEntitlement();
  return (difficultyId) => !canUseDifficulty(difficultyId, plan);
}

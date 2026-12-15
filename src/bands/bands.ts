/**
 * Runtime band selection. The active band is a build-time choice
 * (`VITE_BAND=primary|middle`); when it is unset the app is the all-grades app
 * and nothing is filtered. The band table itself lives in ./bandConfig.ts.
 */
import { parseBandId, BANDS, type BandId } from './bandConfig';

export * from './bandConfig';

let override: { band: BandId | null } | undefined;

/**
 * Tests only: forces the active band (or `null` for "all grades") without
 * rebuilding. Call with `undefined` to go back to the build-time value.
 */
export function setActiveBandOverride(band: BandId | null | undefined): void {
  override = band === undefined ? undefined : { band };
}

/** The band this build serves, or `null` for the all-grades (no band) app. */
export function getActiveBand(): BandId | null {
  if (override) return override.band;
  return parseBandId(import.meta.env.VITE_BAND);
}

/** Whether a grade is served by the active band. With no band every grade is. */
export function isGradeInBand(grade: number): boolean {
  const band = getActiveBand();
  return band === null || BANDS[band].grades.includes(grade);
}

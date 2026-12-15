/**
 * Single source of truth for the app "bands": the two PWAs (primary, grades
 * 1-6; middle, grades 7-9) that are built from this one codebase.
 *
 * Pure data and helpers only (no `import.meta.env`), so vite.config.ts can
 * import it to emit the per-band manifest. Runtime band selection lives in
 * ./bands.ts, which re-exports everything here.
 *
 * Names, colours and links below are PLACEHOLDERS owned by the product owner;
 * change them here and nowhere else.
 */

export type BandId = 'primary' | 'middle';

export interface BandConfig {
  id: BandId;
  /** Grades this app serves. */
  grades: readonly number[];
  /** Display name, per UI language. */
  names: { he: string; en: string };
  /** Value of `data-band` on <html>, used by the theme layer (src/styles/bands.css). */
  themeId: string;
  /** Web app manifest values (emitted by the bandPwa Vite plugin). */
  manifest: {
    name: string;
    description: string;
    shortName: string;
    themeColor: string;
    backgroundColor: string;
    startUrl: string;
    scope: string;
  };
  /** Where the "this grade lives in the other app" page links to. Placeholder until the domain exists. */
  otherAppUrl: string;
}

export const BANDS: Record<BandId, BandConfig> = {
  primary: {
    id: 'primary',
    grades: [1, 2, 3, 4, 5, 6],
    names: { he: 'Mathletica יסודי', en: 'Mathletica Primary' },
    themeId: 'primary',
    manifest: {
      name: 'Mathletica יסודי',
      description: 'Math made lighter — math training activities for primary school (grades 1-6).',
      shortName: 'Mathletica יסודי',
      themeColor: '#0E1116',
      backgroundColor: '#0E1116',
      startUrl: '/',
      scope: '/',
    },
    // No separate middle-school site exists yet: the full app (grades 2-7) is served at math-sigal.netlify.app.
    // Point this at the middle-school site when it exists.
    otherAppUrl: 'https://math-sigal.netlify.app/',
  },
  middle: {
    id: 'middle',
    grades: [7, 8, 9],
    names: { he: 'Mathletica חטיבה', en: 'Mathletica Middle School' },
    themeId: 'middle',
    manifest: {
      name: 'Mathletica חטיבה',
      description: 'Math made lighter — math training activities for middle school (grades 7-9).',
      shortName: 'Mathletica חטיבה',
      themeColor: '#0E1116',
      backgroundColor: '#0E1116',
      startUrl: '/',
      scope: '/',
    },
    otherAppUrl: 'https://mathletica-primary.netlify.app/',
  },
};

export const BAND_IDS = Object.keys(BANDS) as BandId[];

/** Narrows an arbitrary value (an env string) to a band id. */
export function parseBandId(value: unknown): BandId | null {
  return typeof value === 'string' && (BAND_IDS as string[]).includes(value) ? (value as BandId) : null;
}

export function getBandConfig(band: BandId): BandConfig {
  return BANDS[band];
}

/** The band a grade belongs to, or `null` for a grade no band serves. */
export function bandForGrade(grade: number): BandId | null {
  return BAND_IDS.find((id) => BANDS[id].grades.includes(grade)) ?? null;
}

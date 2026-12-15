import { BANDS, type BandId } from '../bands/bandConfig';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Top-level translation branches left untouched (legal copy names the operator; that wording is the owner's call). */
const UNTOUCHED_BRANCHES = new Set(['legal']);

const LEGACY_NAMES: Record<'he' | 'en', string> = { he: 'מתלטיקה', en: 'Mathletica' };

/**
 * For the primary band (חשבוניקס) every UI string that still says the shared
 * product name ("מתלטיקה" / "Mathletica") is rewritten to the band's name, so
 * one place (bandConfig) decides how the app is called. Other bands return the
 * tree unchanged. Pure: does not mutate its input.
 */
export function rebrandForBand<T extends Record<string, Json>>(tree: T, language: 'he' | 'en', band: BandId | null): T {
  if (band !== 'primary') return tree;
  const legacy = LEGACY_NAMES[language];
  const name = BANDS[band].names[language];
  const walk = (value: Json): Json => {
    if (typeof value === 'string') return value.split(legacy).join(name);
    if (Array.isArray(value)) return value.map(walk);
    if (value !== null && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, walk(child)]));
    }
    return value;
  };
  return Object.fromEntries(
    Object.entries(tree).map(([key, child]) => [key, UNTOUCHED_BRANCHES.has(key) ? child : walk(child)]),
  ) as T;
}

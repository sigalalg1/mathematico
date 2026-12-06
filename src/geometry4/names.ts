/** Friendly names for "X says…" questions. Resolved through i18n, so English shows English spellings. */
export const NAME_COUNT = 5;

/** A translatable name reference to put in `promptParams` / `messageParams`; the question view resolves it. */
export function pickName(random: () => number): string {
  return `i18n:geometry4.names.n${Math.floor(random() * NAME_COUNT)}`;
}

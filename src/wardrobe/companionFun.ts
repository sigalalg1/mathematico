/** How many funny lines the companion has per language (primary.companion.fun in primaryPrototype.json). */
export const FUN_LINE_COUNT = 24;
/** A tap or click plays at most one gesture + phrase per this many ms. */
export const FUN_COOLDOWN_MS = 1200;
/** How long a funny phrase stays up. */
export const FUN_BUBBLE_MS = 2500;
/** The harmless gestures a click can play. */
export const CLICK_GESTURES = ["wiggle", "hop", "wink"] as const;
export type ClickGesture = (typeof CLICK_GESTURES)[number];

/** Picks a line index that differs from the previous one (when there is more than one line). Pure given the rng. */
export function pickFunIndex(count: number, rng: () => number, last: number | null): number | null {
  if (count <= 0) return null;
  if (count === 1) return 0;
  const draw = Math.min(count - 2, Math.floor(rng() * (count - 1)));
  // Draw among the other lines: skip over the previous index.
  return last !== null && draw >= last ? draw + 1 : draw;
}

/** Same idea for the click gesture: never the same twice in a row. */
export function pickClickGesture(rng: () => number, last: ClickGesture | null): ClickGesture {
  const pool = CLICK_GESTURES.filter((gesture) => gesture !== last);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

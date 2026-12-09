/** Small exact facts used by the Area generators (whole numbers only). Tests check them against brute-force oracles. */

/** Square tiles or rectangular tiles laid all the same way, never cut: do they cover a w x h floor exactly? */
export function tilesFitSameDirection(floorW: number, floorH: number, tileA: number, tileB: number): boolean {
  return (floorW % tileA === 0 && floorH % tileB === 0) || (floorW % tileB === 0 && floorH % tileA === 0);
}

/** How many tiles cover the floor by area alone (a whole number or `null` when the areas do not divide). */
export function tilesByArea(floorW: number, floorH: number, tileA: number, tileB: number): number | null {
  const floor = floorW * floorH;
  const tile = tileA * tileB;
  return floor % tile === 0 ? floor / tile : null;
}

/** The area of a ring (a strip of width p all around a w x h rectangle). */
export const stripArea = (w: number, h: number, p: number): number => (w + 2 * p) * (h + 2 * p) - w * h;

/** The factor pairs (a, b) with a <= b of a whole number, both at least 1. */
export function factorPairs(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let a = 1; a * a <= n; a += 1) if (n % a === 0) out.push([a, n / a]);
  return out;
}

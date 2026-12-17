/* The dances of the practice-summary fox and the random, non-repeating pick between them. */

export const FOX_DANCE_SPRITES = [
  '/brand/primary/fox-dance.webp',
  '/brand/primary/fox-dance-clap.webp',
  '/brand/primary/fox-dance-disco.webp',
  '/brand/primary/fox-dance-temple.webp',
] as const;

const LAST_KEY = 'cx-fox-dance-last';
let lastVariant: number | null = null;

export function readLast(): number | null {
  if (lastVariant !== null) return lastVariant;
  try {
    const raw = window.sessionStorage.getItem(LAST_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 && n < FOX_DANCE_SPRITES.length ? n : null;
  } catch {
    return null;
  }
}

export function remember(v: number) {
  lastVariant = v;
  try {
    window.sessionStorage.setItem(LAST_KEY, String(v));
  } catch {
    /* storage unavailable: module state is enough */
  }
}

/** Uniform among the dances other than the previous one (uniform among all when there is no previous). */
export function pickFoxVariant(previous: number | null): number {
  const n = FOX_DANCE_SPRITES.length;
  if (previous === null) return Math.floor(Math.random() * n);
  const r = Math.floor(Math.random() * (n - 1));
  return r >= previous ? r + 1 : r;
}

/** Test helper: forget the remembered dance. */
export function resetFoxVariantMemory() {
  lastVariant = null;
  try {
    window.sessionStorage.removeItem(LAST_KEY);
  } catch {
    /* ignore */
  }
}

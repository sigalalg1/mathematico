/* Token artwork paths and timings (see tokenArt.tsx). */

export const TOKEN_COIN_SRC = '/brand/primary/tokens/token-coin.webp';
export const TOKEN_JAR_SRC = '/brand/primary/tokens/token-jar.webp';
export const FOX_HAPPY_SRC = '/brand/primary/tokens/fox-happy-sheet.webp';
export const FOX_HAPPY_FRAMES = 8;
/** One pass of the celebration, in ms (also how long the purchase celebration stays on screen). */
export const FOX_HAPPY_MS = 1600;
export const FOX_HAPPY_ASPECT = 190 / 244;

export function reducedMotion(): boolean {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

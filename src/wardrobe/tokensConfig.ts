/*
 * "השועל שלי" tokens: EVERY number of the token economy lives here, so the owner can change them while play-testing
 * without touching any logic (earning in foxStore.ts, buying in foxStore.ts, screens read only the helpers below).
 *
 * Earning: a qualifying practice (reached the summary with at least QUALIFYING_ANSWERS answered questions; a wrong answer
 * counts as answered, a skipped one does not) pays `perAnswered` per answered question plus `perCorrect` more per correct
 * answer, once per session id. At most `dailyCap` tokens are paid per profile-local calendar day; a practice beyond the cap
 * still counts as a qualifying practice but pays 0.
 */

/** A practice qualifies when at least this many questions were answered. */
export const QUALIFYING_ANSWERS = 5;

export const TOKENS_CONFIG = {
  /** Granted once per profile (flag stored). Set to 0 to remove the starting gift later. */
  startingBalance: 1000,
  perAnswered: 2,
  perCorrect: 3,
  dailyCap: 100,
  /** Price of an item missing from `prices` (so a new manifest item is never free by accident). */
  defaultPrice: 100,
  /** Price in tokens by item id. */
  prices: {
    sunglasses: 30,
    cap: 30,
    'hair-bow': 60,
    'soccer-ball': 60,
    basketball: 80,
    'headband-blue': 80,
    headphones: 150,
    'tennis-racket': 150,
    'wavy-hair': 150,
    'headband-yellow': 100,
    'purple-shirt': 250,
    ukulele: 250,
    microphone: 250,
    'headband-purple': 100,
    'flower-clip': 100,
    skateboard: 400,
    // second icon sheet: basic 60, special 150
    scarf: 60,
    beanie: 60,
    backpack: 60,
    'water-bottle': 60,
    wristbands: 60,
    socks: 60,
    'bow-tie': 60,
    sneakers: 60,
    cape: 150,
    'top-hat': 150,
    'magic-wand': 150,
    'astro-helmet': 150,
    'roller-skates': 150,
    violin: 150,
    drum: 150,
    camera: 150,
    'dance-celebrate': 20,
    'dance-clap': 40,
    'dance-temple': 60,
    'dance-disco': 80,
  } as Record<string, number>,
};

export function priceOf(id: string): number {
  const price = TOKENS_CONFIG.prices[id];
  return typeof price === 'number' && Number.isFinite(price) && price >= 0 ? Math.floor(price) : TOKENS_CONFIG.defaultPrice;
}

/** What a practice would pay before the daily cap (answered/correct are clamped to sane values). */
export function practiceReward(answered: number, correct: number): number {
  const a = Math.max(0, Math.floor(answered));
  const c = Math.max(0, Math.min(a, Math.floor(correct)));
  return a * TOKENS_CONFIG.perAnswered + c * TOKENS_CONFIG.perCorrect;
}

/*
 * The practice companion's gesture repertoire and the end-of-practice mini-dance: pure, so they can be tested with a seeded
 * random source. All gestures are CSS-only and gentle (see companionFox.css); the pickers never return the same gesture twice
 * in a row, whatever played it (an idle moment or a reaction).
 */
import type { AnswerOutcome, Reaction } from './companionReactions';

/** The new gestures (CSS keyframes cx-companion-<name>). */
export const NEW_GESTURES = ['wave', 'spin', 'stretch', 'peek', 'tailwag', 'shimmy', 'moonwalk'] as const;
export type NewGesture = (typeof NEW_GESTURES)[number];

/** How long each gesture plays, in ms (matches the CSS; reactions all stay under the 1.5 s reaction gap). */
export const GESTURE_DURATION_MS: Record<string, number> = {
  bob: 1600,
  tilt: 1600,
  hop: 1200,
  wave: 1400,
  spin: 1100,
  stretch: 1300,
  peek: 1400,
  tailwag: 1100,
  shimmy: 900,
  moonwalk: 1400,
  happy: 1000,
  celebrate: 1400,
  nod: 1100,
  nudge: 1200,
};

/** The look of each reaction: a pool of gestures per reaction, so the fox does not repeat itself. */
export const REACTION_VARIANTS: Record<Reaction, readonly string[]> = {
  happy: ['happy', 'shimmy', 'tailwag', 'wave', 'moonwalk'],
  celebrate: ['celebrate', 'spin'],
  nod: ['nod'],
  nudge: ['nudge', 'peek', 'stretch'],
};

/** Draws from a pool, never returning `last` (when the pool has another entry). Pure given the rng. */
export function pickNoRepeat<T>(pool: readonly T[], rng: () => number, last: T | null): T {
  const choices = pool.length > 1 ? pool.filter((item) => item !== last) : pool;
  return choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))];
}

/** The gesture that plays a reaction (a wrong answer always gets the gentle nod). */
export function pickReactionGesture(reaction: Reaction, rng: () => number, last: string | null): string {
  return pickNoRepeat(REACTION_VARIANTS[reaction], rng, last);
}

/* ---- the end-of-practice dance ---- */

export interface DanceStep {
  gesture: string;
  ms: number;
}

/** A short celebratory dance: shimmy, spin, hop, then the big celebrate (about 2.3 s). */
export const FINALE_STEPS: readonly DanceStep[] = [
  { gesture: 'shimmy', ms: 450 },
  { gesture: 'spin', ms: 550 },
  { gesture: 'hop', ms: 350 },
  { gesture: 'celebrate', ms: 950 },
];
export const FINALE_TOTAL_MS = FINALE_STEPS.reduce((sum, step) => sum + step.ms, 0);
/** The dance is only played where the feedback stays on screen at least this long (otherwise the summary's dance is the finale). */
export const FINALE_MIN_HOLD_MS = 1000;

export interface AnswerInfo {
  /** This was the last question of the practice or exam. */
  last?: boolean;
  /** How long the screen stays on this answer's feedback before moving on (Infinity: until the child moves on). */
  holdMs?: number;
}

/** Whether the companion plays the mini-dance for this answer: the last, graded question, with the feedback shown long enough. */
export function shouldPlayFinale(outcome: AnswerOutcome, info: AnswerInfo | undefined): boolean {
  if (!info?.last || outcome === 'neutral') return false;
  return (info.holdMs ?? 0) >= FINALE_MIN_HOLD_MS;
}

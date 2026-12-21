import { pickNoRepeat } from './companionGestures';

/*
 * The practice companion's gesture schedule: pure, so it can be tested with a seeded random source.
 * One light gesture every 35-70 seconds, never two within 30 seconds of each other.
 */

export const GESTURE_MIN_MS = 35000;
export const GESTURE_MAX_MS = 70000;
/** Hard floor between two gestures, whatever the random source says. */
export const GESTURE_GAP_MS = 30000;

export const GESTURES = ['bob', 'tilt', 'hop', 'wave', 'spin', 'stretch', 'peek', 'tailwag', 'shimmy', 'moonwalk'] as const;
export type Gesture = (typeof GESTURES)[number];

/** Small seeded generator (mulberry32): the same seed always gives the same sequence. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface NextGesture {
  /** Milliseconds from `now` until the gesture. */
  delayMs: number;
  gesture: Gesture;
}

/** The next gesture after `now`; `lastAt` is when the previous one played (or null); `lastGesture` is never repeated. */
export function planNextGesture(rng: () => number, now: number, lastAt: number | null, lastGesture: string | null = null): NextGesture {
  const wanted = GESTURE_MIN_MS + Math.floor(rng() * (GESTURE_MAX_MS - GESTURE_MIN_MS + 1));
  const earliest = lastAt === null ? 0 : lastAt + GESTURE_GAP_MS - now;
  const gesture = pickNoRepeat(GESTURES, rng, lastGesture as Gesture | null);
  return { delayMs: Math.max(wanted, earliest), gesture };
}

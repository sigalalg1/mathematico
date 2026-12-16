import { getActiveBand } from '../bands/bands';
import { readGuestProfile } from '../profile/profileSettings';
import { playSoundEffect } from './soundEffects';

/**
 * Answer feedback of the primary app (חשבוניקס): after an answer is given, a short pleasant
 * sound and vibration when it was right, a distinct gentle "mistake" sound and vibration when not.
 * Each is switched on or off by the user on /profile (`soundEnabled`, `vibrationEnabled`, default on).
 *
 * Call it only from an answer handler (a user gesture), never on page load or when restoring a
 * finished state. The browser's autoplay policy allows sound only after a gesture; the shared
 * AudioContext is created lazily and resumed by `playSoundEffect`.
 */

export interface AnswerFeedbackPrefs {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

/** One short, light pulse for a right answer. */
export const CORRECT_VIBRATION: number | number[] = 35;
/** Two short pulses with a gap: clearly different from the single pulse, still gentle. */
export const WRONG_VIBRATION: number | number[] = [70, 60, 70];

/** Kept in step with the profile by <AnswerFeedbackPrefsSync/>; without it the guest profile on this device is read. */
let synced: AnswerFeedbackPrefs | null = null;

export function setAnswerFeedbackPrefs(prefs: AnswerFeedbackPrefs | null): void {
  synced = prefs;
}

function currentPrefs(): AnswerFeedbackPrefs {
  if (synced) return synced;
  const { soundEnabled, vibrationEnabled } = readGuestProfile();
  return { soundEnabled, vibrationEnabled };
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Vibrates when the device has it (iOS Safari does not: silently nothing) and the child has not asked for reduced motion. */
export function vibrateForAnswer(isCorrect: boolean): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (prefersReducedMotion()) return;
    navigator.vibrate(isCorrect ? CORRECT_VIBRATION : WRONG_VIBRATION);
  } catch {
    // Feedback must never interrupt the lesson.
  }
}

let lastKey: string | null = null;

/**
 * Gives the feedback for one answer. `dedupeKey` identifies that answer: a second call with the
 * same key (a double tap, a re-render) does nothing, so an answer never plays twice.
 * Outside the primary band this is a no-op, so the middle band and the full app are unchanged.
 */
export function giveAnswerFeedback(isCorrect: boolean, dedupeKey?: string): void {
  if (getActiveBand() !== 'primary') return;
  if (dedupeKey !== undefined) {
    if (dedupeKey === lastKey) return;
    lastKey = dedupeKey;
  }
  const prefs = currentPrefs();
  if (prefs.soundEnabled) playSoundEffect(isCorrect ? 'correct' : 'wrong');
  if (prefs.vibrationEnabled) vibrateForAnswer(isCorrect);
}

/** Tests only. */
export function resetAnswerFeedbackForTests(): void {
  lastKey = null;
  synced = null;
}

let instanceCounter = 0;
/** A unique id per hook instance, so keys from two sessions never collide. */
export function nextFeedbackInstanceId(): number {
  instanceCounter += 1;
  return instanceCounter;
}

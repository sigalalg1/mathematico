/*
 * The practice companion's reactions: pure functions (plus a tiny event bus) so the practice and exam engines only have to say
 * "an answer was given". Correct -> a happy hop; wrong -> a gentle encouraging nod (never sad); three correct in a row -> a bigger
 * celebration; a long quiet spell -> a small nudge. Reactions are rate-limited and the speech bubble is rare.
 */

import type { AnswerInfo } from './companionGestures';

export type AnswerOutcome = 'correct' | 'wrong' | 'neutral';
export const REACTIONS = ['happy', 'celebrate', 'nod', 'nudge'] as const;
export type Reaction = (typeof REACTIONS)[number];
export type BubbleKind = 'correct' | 'streak' | 'wrong' | 'nudge';

/** No more than one reaction per this many milliseconds. */
export const REACTION_GAP_MS = 1500;
/** A celebration every this many correct answers in a row. */
export const STREAK_CELEBRATE = 3;
/** The speech bubble shows at most once per this many answers. */
export const BUBBLE_EVERY_ANSWERS = 5;
/** How long a bubble stays. */
export const BUBBLE_MS = 2000;
/** Quiet time (no answer) before the small nudge, and the pause before the next one. */
export const IDLE_NUDGE_MS = 30000;

export interface CompanionState {
  /** Correct answers in a row. */
  streak: number;
  /** Answers since the last bubble (starts "ready"). */
  sinceBubble: number;
  /** When the last reaction played (null = never). */
  lastReactionAt: number | null;
}

export const initialCompanionState: CompanionState = { streak: 0, sinceBubble: BUBBLE_EVERY_ANSWERS, lastReactionAt: null };

export interface ReactionResult {
  state: CompanionState;
  reaction: Reaction | null;
  bubble: BubbleKind | null;
}

/** The streak after an answer: correct adds one, wrong resets, neutral (skipped / not graded) leaves it. */
export function nextStreak(streak: number, outcome: AnswerOutcome): number {
  if (outcome === 'correct') return streak + 1;
  if (outcome === 'wrong') return 0;
  return streak;
}

/** Whether a reaction may play now (rate limit). */
export function canReact(now: number, lastAt: number | null): boolean {
  return lastAt === null || now - lastAt >= REACTION_GAP_MS;
}

/** A bubble is shown on the first eligible reaction, then at most once per five answers, and then only some of the time. */
function wantsBubble(sinceBubble: number, rng: () => number): boolean {
  return sinceBubble >= BUBBLE_EVERY_ANSWERS && rng() < 0.7;
}

/** What the fox does for one answer. The streak always counts; the reaction is dropped when it would come too soon. */
export function reactToAnswer(state: CompanionState, outcome: AnswerOutcome, now: number, rng: () => number): ReactionResult {
  const streak = nextStreak(state.streak, outcome);
  const sinceBubble = outcome === 'neutral' ? state.sinceBubble : state.sinceBubble + 1;
  const base: CompanionState = { ...state, streak, sinceBubble };
  if (outcome === 'neutral' || !canReact(now, state.lastReactionAt)) return { state: base, reaction: null, bubble: null };

  const celebrate = outcome === 'correct' && streak > 0 && streak % STREAK_CELEBRATE === 0;
  const reaction: Reaction = outcome === 'wrong' ? 'nod' : celebrate ? 'celebrate' : 'happy';
  const kind: BubbleKind = outcome === 'wrong' ? 'wrong' : celebrate ? 'streak' : 'correct';
  // A celebration always deserves its bubble once the pacing allows it.
  const bubble = (celebrate && sinceBubble >= BUBBLE_EVERY_ANSWERS) || wantsBubble(sinceBubble, rng) ? kind : null;
  return {
    state: { ...base, lastReactionAt: now, sinceBubble: bubble ? 0 : sinceBubble },
    reaction,
    bubble,
  };
}

/** The small nudge after a long quiet spell (rate limited like any reaction). */
export function reactToIdle(state: CompanionState, now: number, rng: () => number): ReactionResult {
  if (!canReact(now, state.lastReactionAt)) return { state, reaction: null, bubble: null };
  const bubble = wantsBubble(state.sinceBubble, rng) ? 'nudge' : null;
  return { state: { ...state, lastReactionAt: now, sinceBubble: bubble ? 0 : state.sinceBubble }, reaction: 'nudge', bubble };
}

/** Picks one line of a list with the random source (deterministic for a seed). */
export function pickLine<T>(lines: readonly T[], rng: () => number): T | null {
  if (lines.length === 0) return null;
  return lines[Math.min(lines.length - 1, Math.floor(rng() * lines.length))];
}

/* ---- the tiny event bus: the engines call emitCompanionAnswer, the companion listens ---- */

type Listener = (outcome: AnswerOutcome, info?: AnswerInfo) => void;
const listeners = new Set<Listener>();

export function emitCompanionAnswer(outcome: AnswerOutcome, info?: AnswerInfo): void {
  listeners.forEach((listener) => listener(outcome, info));
}

export function subscribeCompanionAnswers(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

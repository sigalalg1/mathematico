import { describe, expect, it } from 'vitest';
import { seededRandom } from '../companionSchedule';
import {
  BUBBLE_EVERY_ANSWERS,
  REACTION_GAP_MS,
  canReact,
  initialCompanionState,
  nextStreak,
  pickLine,
  reactToAnswer,
  reactToIdle,
  type CompanionState,
} from '../companionReactions';

describe('companion reactions', () => {
  it('counts the streak: correct adds, wrong resets, neutral keeps', () => {
    expect(nextStreak(2, 'correct')).toBe(3);
    expect(nextStreak(2, 'wrong')).toBe(0);
    expect(nextStreak(2, 'neutral')).toBe(2);
  });

  it('rate-limits to one reaction per 1.5 s but still counts the streak', () => {
    expect(canReact(1000, null)).toBe(true);
    expect(canReact(1000 + REACTION_GAP_MS - 1, 1000)).toBe(false);
    expect(canReact(1000 + REACTION_GAP_MS, 1000)).toBe(true);
    const first = reactToAnswer(initialCompanionState, 'correct', 1000, () => 0.99);
    expect(first.reaction).toBe('happy');
    const second = reactToAnswer(first.state, 'correct', 1500, () => 0.99);
    expect(second.reaction).toBeNull();
    expect(second.state.streak).toBe(2);
  });

  it('hops for right, nods for wrong (never a sad one), celebrates on the third right in a row', () => {
    const rng = seededRandom(3);
    let state: CompanionState = initialCompanionState;
    const seen: Array<string | null> = [];
    for (const [i, outcome] of (['correct', 'correct', 'correct', 'wrong', 'correct'] as const).entries()) {
      const r = reactToAnswer(state, outcome, i * 2000, rng);
      state = r.state;
      seen.push(r.reaction);
    }
    expect(seen).toEqual(['happy', 'happy', 'celebrate', 'nod', 'happy']);
  });

  it('shows a bubble at most once per five answers and is deterministic for a seed', () => {
    const run = (seed: number) => {
      const rng = seededRandom(seed);
      let state: CompanionState = initialCompanionState;
      const bubbles: number[] = [];
      for (let i = 0; i < 40; i += 1) {
        const r = reactToAnswer(state, i % 4 === 3 ? 'wrong' : 'correct', i * 2000, rng);
        state = r.state;
        if (r.bubble) bubbles.push(i);
      }
      return bubbles;
    };
    expect(run(11)).toEqual(run(11));
    const bubbles = run(11);
    expect(bubbles.length).toBeGreaterThan(0);
    for (let i = 1; i < bubbles.length; i += 1) expect(bubbles[i] - bubbles[i - 1]).toBeGreaterThanOrEqual(BUBBLE_EVERY_ANSWERS);
  });

  it('ignores neutral answers for reactions and nudges only when allowed', () => {
    expect(reactToAnswer(initialCompanionState, 'neutral', 0, () => 0).reaction).toBeNull();
    expect(reactToIdle(initialCompanionState, 40000, () => 0).reaction).toBe('nudge');
    const busy = { ...initialCompanionState, lastReactionAt: 39500 };
    expect(reactToIdle(busy, 40000, () => 0).reaction).toBeNull();
  });

  it('picks a line from a list', () => {
    expect(pickLine(['a', 'b'], () => 0.99)).toBe('b');
    expect(pickLine([], () => 0)).toBeNull();
  });
});

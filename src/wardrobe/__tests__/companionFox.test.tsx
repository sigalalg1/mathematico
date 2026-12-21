import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompanionFox } from '../CompanionFox';
import { writeCompanionEnabled } from '../companionPref';
import { foxStorageKey, emptyFoxState, writeFox } from '../foxStore';
import { emitCompanionAnswer, IDLE_NUDGE_MS } from '../companionReactions';
import { GESTURES, GESTURE_GAP_MS, GESTURE_MAX_MS, GESTURE_MIN_MS, planNextGesture, seededRandom } from '../companionSchedule';
import {
  FINALE_MIN_HOLD_MS,
  FINALE_STEPS,
  FINALE_TOTAL_MS,
  NEW_GESTURES,
  REACTION_VARIANTS,
  pickNoRepeat,
  pickReactionGesture,
  shouldPlayFinale,
} from '../companionGestures';

const HAPPY_VARIANTS = REACTION_VARIANTS.happy;

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => (key === 'primary.companion.fun' ? ['שורה א', 'שורה ב', 'שורה ג'] : key) }),
}));
vi.mock('../../bands/bands', () => ({ getActiveBand: () => 'primary' }));

function mockMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({ matches: reduce && q.includes('reduce'), addEventListener() {}, removeEventListener() {} })) as never;
}

describe('companion schedule', () => {
  it('is deterministic for a seed and stays inside 35-70 s', () => {
    const run = (seed: number) => {
      const rng = seededRandom(seed);
      return Array.from({ length: 50 }, () => planNextGesture(rng, 0, null));
    };
    expect(run(7)).toEqual(run(7));
    for (const { delayMs } of run(7)) {
      expect(delayMs).toBeGreaterThanOrEqual(GESTURE_MIN_MS);
      expect(delayMs).toBeLessThanOrEqual(GESTURE_MAX_MS);
    }
  });

  it('never plans two gestures closer than 30 s, even with a tiny random draw', () => {
    const next = planNextGesture(() => 0, 21000, 1000);
    expect(21000 + next.delayMs - 1000).toBeGreaterThanOrEqual(GESTURE_GAP_MS);
    const late = planNextGesture(() => 0, 1000, 1000);
    expect(late.delayMs).toBeGreaterThanOrEqual(GESTURE_GAP_MS);
  });
});

describe('CompanionFox', () => {
  beforeEach(() => {
    localStorage.clear();
    mockMotion(false);
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('renders the saved look, decorative and non-interactive', () => {
    writeFox('guest', { ...emptyFoxState(), owned: ['cap'], look: { head: 'cap' } });
    const { getByTestId } = render(<CompanionFox />);
    const box = getByTestId('companion-fox');
    expect(box.getAttribute('aria-hidden')).toBe('true');
    expect(document.body.querySelector('img[data-item="cap"]')).not.toBeNull();
    expect(localStorage.getItem(foxStorageKey('guest'))).not.toBeNull();
  });

  it('is hidden when switched off', () => {
    writeCompanionEnabled('guest', false);
    const { queryByTestId } = render(<CompanionFox />);
    expect(queryByTestId('companion-fox')).toBeNull();
  });

  it('plays a gesture after the delay, then goes quiet again', () => {
    const { getByTestId } = render(<CompanionFox />);
    expect(getByTestId('companion-fox').dataset.gesture).toBe('none');
    let waited = 0;
    const idleGesture = () => (GESTURES as readonly string[]).includes(getByTestId('companion-fox').dataset.gesture ?? '');
    while (!idleGesture() && waited <= GESTURE_MAX_MS) {
      act(() => void vi.advanceTimersByTime(500));
      waited += 500;
    }
    // (the 30 s quiet-spell nudge may be the first thing to play: its variants are idle gestures too)
    expect(waited).toBeGreaterThanOrEqual(Math.min(GESTURE_MIN_MS, IDLE_NUDGE_MS));
    expect(waited).toBeLessThanOrEqual(GESTURE_MAX_MS + 500);
    act(() => void vi.advanceTimersByTime(2000));
    expect(getByTestId('companion-fox').dataset.gesture).toBe('none');
  });

  it('reacts to answers: hop for right, nod for wrong, celebrate on three in a row', () => {
    const { getByTestId } = render(<CompanionFox />);
    const gesture = () => getByTestId('companion-fox').dataset.gesture;
    act(() => emitCompanionAnswer('correct'));
    expect(HAPPY_VARIANTS).toContain(gesture());
    act(() => void vi.advanceTimersByTime(2000));
    expect(gesture()).toBe('none');
    act(() => emitCompanionAnswer('wrong'));
    expect(gesture()).toBe('nod');
    act(() => void vi.advanceTimersByTime(2000));
    for (let i = 0; i < 3; i += 1) {
      act(() => emitCompanionAnswer('correct'));
      if (i < 2) act(() => void vi.advanceTimersByTime(2000));
    }
    expect(REACTION_VARIANTS.celebrate).toContain(gesture());
  });

  it('nudges after a long quiet spell', () => {
    const { getByTestId } = render(<CompanionFox />);
    act(() => void vi.advanceTimersByTime(IDLE_NUDGE_MS + 100));
    expect([...REACTION_VARIANTS.nudge, ...GESTURES]).toContain(getByTestId('companion-fox').dataset.gesture);
  });

  it('is static under reduced motion', () => {
    mockMotion(true);
    const { getByTestId } = render(<CompanionFox />);
    act(() => void vi.advanceTimersByTime(GESTURE_MAX_MS * 3));
    expect(getByTestId('companion-fox').dataset.gesture).toBe('none');
    act(() => emitCompanionAnswer('correct'));
    expect(getByTestId('companion-fox').dataset.gesture).toBe('none');
    expect(getByTestId('companion-fox').dataset.reduced).toBe('true');
  });
});

describe('CompanionFox in a card slot', () => {
  beforeEach(() => {
    localStorage.clear();
    mockMotion(false);
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('shows a funny phrase on click without a tab stop, then hides it; a second tap inside the cooldown does nothing', () => {
    const { getByTestId, queryByTestId } = render(<CompanionFox variant="slot" />);
    const box = getByTestId('companion-fox');
    expect(box.getAttribute('aria-hidden')).toBe('true');
    expect(box.hasAttribute('tabindex')).toBe(false);
    expect(box.dataset.variant).toBe('slot');
    expect(queryByTestId('companion-bubble')).toBeNull();
    act(() => void box.click());
    expect(['wiggle', 'hop', 'wink']).toContain(box.dataset.gesture);
    expect(getByTestId('companion-bubble').textContent).toMatch(/^שורה/);
    act(() => void vi.advanceTimersByTime(1100));
    expect(box.dataset.gesture).toBe('none');
    // a second tap within the 1.2 s cooldown changes nothing; after it, a new phrase is shown
    const first = getByTestId('companion-bubble').textContent;
    act(() => void box.click());
    expect(box.dataset.gesture).toBe('none');
    act(() => void vi.advanceTimersByTime(200));
    act(() => void box.click());
    expect(getByTestId('companion-bubble').textContent).not.toBe(first);
    act(() => void vi.advanceTimersByTime(2600));
    expect(queryByTestId('companion-bubble')).toBeNull();
  });

  it('the page variant is not interactive', () => {
    const { getByTestId } = render(<CompanionFox />);
    const box = getByTestId('companion-fox');
    act(() => void box.click());
    expect(box.dataset.gesture).toBe('none');
  });

  it('a click while a reaction is playing is ignored (reactions keep priority)', () => {
    const { getByTestId } = render(<CompanionFox variant="slot" />);
    const box = getByTestId('companion-fox');
    act(() => emitCompanionAnswer('correct'));
    const playing = box.dataset.gesture;
    expect(HAPPY_VARIANTS).toContain(playing);
    act(() => void box.click());
    expect(box.dataset.gesture).toBe(playing);
  });

  it('steps the page-level fox aside while a slot shows the companion', async () => {
    const { registerCompanionSlot } = await import('../companionAnchor');
    const { queryByTestId } = render(<CompanionFox />);
    expect(queryByTestId('companion-fox')).not.toBeNull();
    let release = () => {};
    act(() => {
      release = registerCompanionSlot();
    });
    expect(queryByTestId('companion-fox')).toBeNull();
    act(() => release());
    expect(queryByTestId('companion-fox')).not.toBeNull();
  });
});

describe('gesture picker', () => {
  it('has at least five new gestures in the idle set', () => {
    expect(NEW_GESTURES.length).toBeGreaterThanOrEqual(5);
    for (const gesture of NEW_GESTURES) expect(GESTURES).toContain(gesture);
  });

  it('never repeats the previous gesture, and is deterministic for a seed', () => {
    const run = (seed: number) => {
      const rng = seededRandom(seed);
      const out: string[] = [];
      let last: string | null = null;
      for (let i = 0; i < 300; i += 1) {
        last = pickNoRepeat(GESTURES, rng, last as never);
        out.push(last);
      }
      return out;
    };
    const a = run(42);
    expect(a).toEqual(run(42));
    for (let i = 1; i < a.length; i += 1) expect(a[i]).not.toBe(a[i - 1]);
    expect(new Set(a).size).toBe(GESTURES.length); // all of them show up
  });

  it('planNextGesture never returns the last gesture', () => {
    const rng = seededRandom(9);
    let last: string | null = 'wave';
    for (let i = 0; i < 100; i += 1) {
      const next = planNextGesture(rng, 0, null, last);
      expect(next.gesture).not.toBe(last);
      last = next.gesture;
    }
  });

  it('reaction variants never repeat either and wrong answers always nod', () => {
    const rng = seededRandom(3);
    let last: string | null = null;
    for (let i = 0; i < 100; i += 1) {
      const g = pickReactionGesture('happy', rng, last);
      expect(g).not.toBe(last);
      last = g;
    }
    expect(pickReactionGesture('nod', rng, 'nod')).toBe('nod');
  });
});

describe('end-of-practice dance trigger', () => {
  it('plays only for the last graded question whose feedback stays long enough', () => {
    expect(shouldPlayFinale('correct', { last: true, holdMs: 1800 })).toBe(true);
    expect(shouldPlayFinale('wrong', { last: true, holdMs: Infinity })).toBe(true);
    expect(shouldPlayFinale('correct', { last: true, holdMs: FINALE_MIN_HOLD_MS })).toBe(true);
    expect(shouldPlayFinale('correct', { last: true, holdMs: 450 })).toBe(false);
    expect(shouldPlayFinale('correct', { last: false, holdMs: 1800 })).toBe(false);
    expect(shouldPlayFinale('neutral', { last: true, holdMs: 1800 })).toBe(false);
    expect(shouldPlayFinale('correct', undefined)).toBe(false);
    expect(shouldPlayFinale('correct', { last: true })).toBe(false);
  });

  it('is a 2-2.5 s sequence of the new gestures ending with the big celebrate', () => {
    expect(FINALE_TOTAL_MS).toBeGreaterThanOrEqual(2000);
    expect(FINALE_TOTAL_MS).toBeLessThanOrEqual(2500);
    expect(FINALE_STEPS[FINALE_STEPS.length - 1].gesture).toBe('celebrate');
    expect(FINALE_STEPS.map((step) => step.gesture)).toEqual(expect.arrayContaining(['shimmy', 'spin', 'hop']));
    for (let i = 1; i < FINALE_STEPS.length; i += 1) expect(FINALE_STEPS[i].gesture).not.toBe(FINALE_STEPS[i - 1].gesture);
  });
});

describe('CompanionFox end-of-practice dance', () => {
  beforeEach(() => {
    localStorage.clear();
    mockMotion(false);
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('dances through the steps on the last answer, then settles', () => {
    const { getByTestId } = render(<CompanionFox variant="slot" />);
    const box = getByTestId('companion-fox');
    expect(box.dataset.finale).toBe('false');
    act(() => emitCompanionAnswer('correct', { last: true, holdMs: 1800 }));
    expect(box.dataset.finale).toBe('true');
    const seen: string[] = [box.dataset.gesture ?? ''];
    for (let t = 0; t < FINALE_TOTAL_MS; t += 50) {
      act(() => void vi.advanceTimersByTime(50));
      const g = box.dataset.gesture ?? '';
      if (g !== seen[seen.length - 1] && g !== 'none') seen.push(g);
    }
    expect(seen).toEqual(FINALE_STEPS.map((step) => step.gesture));
    act(() => void vi.advanceTimersByTime(100));
    expect(box.dataset.finale).toBe('false');
    expect(box.dataset.gesture).toBe('none');
  });

  it('does not dance when the feedback is too short or the answer is not the last', () => {
    const { getByTestId } = render(<CompanionFox variant="slot" />);
    const box = getByTestId('companion-fox');
    act(() => emitCompanionAnswer('correct', { last: true, holdMs: 450 }));
    expect(box.dataset.finale).toBe('false');
    expect(HAPPY_VARIANTS).toContain(box.dataset.gesture);
    act(() => void vi.advanceTimersByTime(2000));
    act(() => emitCompanionAnswer('correct', { last: false, holdMs: 1800 }));
    expect(box.dataset.finale).toBe('false');
  });

  it('stays static under reduced motion and unmounts cleanly mid-dance', () => {
    mockMotion(true);
    const reduced = render(<CompanionFox variant="slot" />);
    act(() => emitCompanionAnswer('correct', { last: true, holdMs: 1800 }));
    expect(reduced.getByTestId('companion-fox').dataset.finale).toBe('false');
    reduced.unmount();
    mockMotion(false);
    const { unmount } = render(<CompanionFox variant="slot" />);
    act(() => emitCompanionAnswer('correct', { last: true, holdMs: 1800 }));
    unmount();
    expect(() => act(() => void vi.advanceTimersByTime(3000))).not.toThrow();
  });
});

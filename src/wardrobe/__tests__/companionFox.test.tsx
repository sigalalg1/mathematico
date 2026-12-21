import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompanionFox } from '../CompanionFox';
import { writeCompanionEnabled } from '../companionPref';
import { foxStorageKey, emptyFoxState, writeFox } from '../foxStore';
import { emitCompanionAnswer, IDLE_NUDGE_MS } from '../companionReactions';
import { GESTURE_GAP_MS, GESTURE_MAX_MS, GESTURE_MIN_MS, planNextGesture, seededRandom } from '../companionSchedule';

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
    const idleGesture = () => ['bob', 'tilt', 'hop'].includes(getByTestId('companion-fox').dataset.gesture ?? '');
    while (!idleGesture() && waited <= GESTURE_MAX_MS) {
      act(() => void vi.advanceTimersByTime(500));
      waited += 500;
    }
    expect(waited).toBeGreaterThanOrEqual(GESTURE_MIN_MS);
    expect(waited).toBeLessThanOrEqual(GESTURE_MAX_MS + 500);
    act(() => void vi.advanceTimersByTime(2000));
    expect(getByTestId('companion-fox').dataset.gesture).toBe('none');
  });

  it('reacts to answers: hop for right, nod for wrong, celebrate on three in a row', () => {
    const { getByTestId } = render(<CompanionFox />);
    const gesture = () => getByTestId('companion-fox').dataset.gesture;
    act(() => emitCompanionAnswer('correct'));
    expect(gesture()).toBe('happy');
    act(() => void vi.advanceTimersByTime(2000));
    expect(gesture()).toBe('none');
    act(() => emitCompanionAnswer('wrong'));
    expect(gesture()).toBe('nod');
    act(() => void vi.advanceTimersByTime(2000));
    for (let i = 0; i < 3; i += 1) {
      act(() => emitCompanionAnswer('correct'));
      if (i < 2) act(() => void vi.advanceTimersByTime(2000));
    }
    expect(gesture()).toBe('celebrate');
  });

  it('nudges after a long quiet spell', () => {
    const { getByTestId } = render(<CompanionFox />);
    act(() => void vi.advanceTimersByTime(IDLE_NUDGE_MS + 100));
    expect(['nudge', 'bob', 'tilt', 'hop']).toContain(getByTestId('companion-fox').dataset.gesture);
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
    expect(box.dataset.gesture).toBe('happy');
    act(() => void box.click());
    expect(box.dataset.gesture).toBe('happy');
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

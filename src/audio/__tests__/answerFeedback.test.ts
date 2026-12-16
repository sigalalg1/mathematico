import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setActiveBandOverride } from '../../bands/bands';
import { CORRECT_VIBRATION, WRONG_VIBRATION, giveAnswerFeedback, resetAnswerFeedbackForTests, setAnswerFeedbackPrefs } from '../answerFeedback';
import * as sounds from '../soundEffects';

let play: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  play = vi.spyOn(sounds, 'playSoundEffect').mockImplementation(() => undefined);
  setActiveBandOverride('primary');
  resetAnswerFeedbackForTests();
  localStorage.clear();
  Object.defineProperty(navigator, 'vibrate', { value: vi.fn(() => true), configurable: true, writable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setActiveBandOverride(undefined);
});

describe('giveAnswerFeedback', () => {
  it('plays the right sound and vibration for a correct and a wrong answer', () => {
    giveAnswerFeedback(true);
    expect(play).toHaveBeenLastCalledWith('correct');
    expect(navigator.vibrate).toHaveBeenLastCalledWith(CORRECT_VIBRATION);
    giveAnswerFeedback(false);
    expect(play).toHaveBeenLastCalledWith('wrong');
    expect(navigator.vibrate).toHaveBeenLastCalledWith(WRONG_VIBRATION);
  });

  it('does nothing twice for the same answer key', () => {
    giveAnswerFeedback(true, 'a');
    giveAnswerFeedback(true, 'a');
    expect(play).toHaveBeenCalledTimes(1);
    giveAnswerFeedback(true, 'b');
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('respects each toggle separately', () => {
    setAnswerFeedbackPrefs({ soundEnabled: false, vibrationEnabled: true });
    giveAnswerFeedback(true);
    expect(play).not.toHaveBeenCalled();
    expect(navigator.vibrate).toHaveBeenCalledTimes(1);
    setAnswerFeedbackPrefs({ soundEnabled: true, vibrationEnabled: false });
    giveAnswerFeedback(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(navigator.vibrate).toHaveBeenCalledTimes(1);
  });

  it('reads the guest profile on this device when nothing is synced', () => {
    localStorage.setItem('mathematico-guest-profile', JSON.stringify({ soundEnabled: false }));
    giveAnswerFeedback(false);
    expect(play).not.toHaveBeenCalled();
    expect(navigator.vibrate).toHaveBeenCalledTimes(1);
  });

  it('is safe without navigator.vibrate (iOS Safari): sound only, no error', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true, writable: true });
    expect(() => giveAnswerFeedback(true)).not.toThrow();
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('skips the vibration under prefers-reduced-motion but keeps the sound', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    giveAnswerFeedback(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(navigator.vibrate).not.toHaveBeenCalled();
  });

  it('does nothing outside the primary band', () => {
    setActiveBandOverride('middle');
    giveAnswerFeedback(true);
    setActiveBandOverride(null);
    giveAnswerFeedback(false);
    expect(play).not.toHaveBeenCalled();
    expect(navigator.vibrate).not.toHaveBeenCalled();
  });
});

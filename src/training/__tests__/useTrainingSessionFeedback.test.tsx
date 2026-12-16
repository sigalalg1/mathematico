import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTrainingSession } from '../useTrainingSession';
import { setActiveBandOverride } from '../../bands/bands';
import { resetAnswerFeedbackForTests, setAnswerFeedbackPrefs } from '../../audio/answerFeedback';
import * as sounds from '../../audio/soundEffects';
import type { TrainingActivityDefinition, TrainingConfiguration } from '../../types/training';

const activity: TrainingActivityDefinition = {
  id: 'feedbackActivity',
  i18nPrefix: 'feedbackActivity',
  capabilities: {
    questionCounts: [3],
    defaultQuestionCount: 3,
    difficulties: [],
    defaultDifficultyId: null,
    supportsChallenge: false,
    challengeQuestionCounts: [],
    paceRecordMinAccuracy: 1,
    rulesVersion: 1,
  },
  generateQuestions: ({ count }) =>
    Array.from({ length: count }, (_, index) => ({ id: `q${index}`, prompt: `${index} + 1`, answer: String(index + 1), options: [String(index + 1), 'x'] })),
};
const configuration: TrainingConfiguration = { activityId: 'feedbackActivity', difficultyId: null, questionCount: 3, rulesVersion: 1 };

let play: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  play = vi.spyOn(sounds, 'playSoundEffect').mockImplementation(() => undefined);
  setActiveBandOverride('primary');
  resetAnswerFeedbackForTests();
  Object.defineProperty(navigator, 'vibrate', { value: vi.fn(() => true), configurable: true, writable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  setActiveBandOverride(undefined);
});

const setup = () => renderHook(() => useTrainingSession({ activity, configuration, mode: 'practice' }));

describe('useTrainingSession answer feedback (primary band)', () => {
  it('is silent on load, then one correct and one wrong feedback per answer', () => {
    const { result } = setup();
    expect(play).not.toHaveBeenCalled();
    expect(navigator.vibrate).not.toHaveBeenCalled();

    act(() => result.current.submit('1'));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenLastCalledWith('correct');
    act(() => result.current.advance());

    act(() => result.current.submit('x'));
    expect(play).toHaveBeenCalledTimes(2);
    expect(play).toHaveBeenLastCalledWith('wrong');
    expect(navigator.vibrate).toHaveBeenCalledTimes(2);
  });

  it('plays once for a double tap on the same answer', () => {
    const { result } = setup();
    act(() => {
      result.current.submit('1');
      result.current.submit('1');
    });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('gives feedback again for each wrong retry, and respects the switches', () => {
    const { result } = setup();
    act(() => result.current.submit('x'));
    act(() => result.current.retry());
    act(() => result.current.submit('x'));
    expect(play).toHaveBeenCalledTimes(2);

    setAnswerFeedbackPrefs({ soundEnabled: false, vibrationEnabled: false });
    act(() => result.current.submit('1'));
    expect(play).toHaveBeenCalledTimes(2);
    expect(navigator.vibrate).toHaveBeenCalledTimes(2);
  });

  it('stays silent outside the primary band', () => {
    setActiveBandOverride(null);
    const { result } = setup();
    act(() => result.current.submit('1'));
    expect(play).not.toHaveBeenCalled();
  });
});

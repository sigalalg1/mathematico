import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { setActiveBandOverride } from '../../bands/bands';
import { useTrainingSession } from '../../training/useTrainingSession';
import type { TrainingActivityDefinition, TrainingConfiguration } from '../../types/training';
import { getRunningHandles } from '../bridge';
import { applyTestParam } from '../flag';
import { useTestModePracticeRun } from '../hooks';

const activity: TrainingActivityDefinition = {
  id: 'testActivity',
  i18nPrefix: 'testActivity',
  capabilities: {
    questionCounts: [6],
    defaultQuestionCount: 6,
    difficulties: [],
    defaultDifficultyId: null,
    supportsChallenge: false,
    challengeQuestionCounts: [],
    paceRecordMinAccuracy: 1,
    rulesVersion: 1,
  },
  generateQuestions: ({ count }) =>
    Array.from({ length: count }, (_, i) => ({ id: `q${i}`, prompt: `${i}+1`, answer: String(i + 1), options: [String(i + 1), 'x'] })),
};
const configuration: TrainingConfiguration = { activityId: 'testActivity', difficultyId: null, questionCount: 6, rulesVersion: 1 };

function Harness() {
  const session = useTrainingSession({ activity, configuration, mode: 'practice' });
  useTestModePracticeRun(session);
  return (
    <p data-testid="out">
      {session.result ? `done ${session.result.correctCount}/${session.total}` : `at ${session.index} of ${session.total}`}
      {session.answers.length}
    </p>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(() => setActiveBandOverride(undefined));

describe('practice finish-now (real session path)', () => {
  it('registers nothing when test mode is off', () => {
    render(<Harness />);
    expect(getRunningHandles().practice).toBeNull();
  });

  it.each([
    ['allCorrect', 'done 6/6'],
    ['someWrong', 'done 3/6'],
  ] as const)('%s: the session completes with a real result (%s)', (outcome, expected) => {
    applyTestParam('?test=1');
    const { unmount } = render(<Harness />);
    const handle = getRunningHandles().practice!;
    expect(handle.remaining()).toBe(6);
    act(() => {
      expect(handle.finish(outcome)).toEqual({ filled: 6, total: 6 });
    });
    expect(screen.getByTestId('out').textContent).toBe(`${expected}6`);
    unmount();
    expect(getRunningHandles().practice).toBeNull();
  });
});

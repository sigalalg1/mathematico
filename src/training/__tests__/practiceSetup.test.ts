import { beforeEach, describe, expect, it } from 'vitest';
import { initialPracticeSetup, practiceSetupKey, readPracticeSetup, rememberPracticeSetup } from '../practiceSetup';

const caps = {
  questionCounts: [5, 10, 20],
  defaultQuestionCount: 5,
  difficulties: [
    { id: 'basic', labelKey: 'a', descriptionKey: 'a' },
    { id: 'intermediate', labelKey: 'b', descriptionKey: 'b' },
    { id: 'advanced', labelKey: 'c', descriptionKey: 'c' },
  ],
};

beforeEach(() => localStorage.clear());

describe('practice setup defaults and memory', () => {
  it('defaults to 10 questions on the easiest level', () => {
    expect(initialPracticeSetup('act', caps, readPracticeSetup(null))).toEqual({ count: 10, difficultyId: 'basic' });
  });

  it("falls back to the activity's own count when 10 is not offered", () => {
    expect(initialPracticeSetup('act', { ...caps, questionCounts: [5, 8], defaultQuestionCount: 8 }, readPracticeSetup(null)).count).toBe(8);
  });

  it('remembers the last count and the level per activity, per profile', () => {
    rememberPracticeSetup('u1:child:k1', 'act', 20, 'advanced');
    expect(initialPracticeSetup('act', caps, readPracticeSetup('u1:child:k1'))).toEqual({ count: 20, difficultyId: 'advanced' });
    // another activity: the count carries over, the level starts easy
    expect(initialPracticeSetup('other', caps, readPracticeSetup('u1:child:k1'))).toEqual({ count: 20, difficultyId: 'basic' });
    // another child is untouched
    expect(initialPracticeSetup('act', caps, readPracticeSetup('u1'))).toEqual({ count: 10, difficultyId: 'basic' });
  });

  it('ignores remembered values the activity does not offer, and bad stored data', () => {
    rememberPracticeSetup(null, 'act', 50, 'legendary');
    expect(initialPracticeSetup('act', caps, readPracticeSetup(null))).toEqual({ count: 10, difficultyId: 'basic' });
    localStorage.setItem(practiceSetupKey(null), '{not json');
    expect(readPracticeSetup(null)).toEqual({ count: null, difficulties: {} });
  });
});

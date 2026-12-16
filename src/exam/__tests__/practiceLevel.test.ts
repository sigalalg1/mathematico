import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrainingCapabilities, TrainingQuestion } from '../../types/training';
import { getTrainingActivity } from '../../training/registry';
import { FREE_DIFFICULTIES } from '../../licensing/policy';
import { getExamGrades, getExamTopics } from '../examCatalog';
import { createTrainingGenerator } from '../examSession';
import {
  PRACTICE_LEVELS,
  levelIndex,
  personalChoiceKey,
  personalStartPath,
  readPersonalChoice,
  resolveLevelDifficulty,
  writePersonalChoice,
} from '../practiceLevel';

const option = (id: string) => ({ id, labelKey: `l.${id}`, descriptionKey: `d.${id}` });
const caps = (ids: string[]): Pick<TrainingCapabilities, 'difficulties' | 'defaultDifficultyId'> => ({
  difficulties: ids.map(option),
  defaultDifficultyId: ids[0] ?? null,
});
const free = () => false;
const onlyBasicFree = (id: string) => !FREE_DIFFICULTIES.includes(id);

describe('resolveLevelDifficulty', () => {
  it('maps easy / medium / hard onto the declared order', () => {
    const three = caps(['a', 'b', 'c']);
    expect(PRACTICE_LEVELS.map((level) => resolveLevelDifficulty(three, level, free).difficultyId)).toEqual(['a', 'b', 'c']);
    const five = caps(['basic', 'noCross', 'crossTen', 'doubles', 'mixed']);
    expect(PRACTICE_LEVELS.map((level) => resolveLevelDifficulty(five, level, free).difficultyId)).toEqual(['basic', 'crossTen', 'mixed']);
  });

  it('uses the nearest level when there are fewer than three, and the default when there are none', () => {
    expect(PRACTICE_LEVELS.map((level) => resolveLevelDifficulty(caps(['only']), level, free).difficultyId)).toEqual(['only', 'only', 'only']);
    expect(PRACTICE_LEVELS.map((level) => levelIndex(level, 2))).toEqual([0, 1, 1]);
    expect(resolveLevelDifficulty({ difficulties: [], defaultDifficultyId: null }, 'hard', free)).toEqual({ difficultyId: null, fellBack: false });
    expect(resolveLevelDifficulty({ difficulties: [], defaultDifficultyId: 'x' }, 'hard', free)).toEqual({ difficultyId: 'x', fellBack: false });
  });

  it('never serves a locked difficulty: falls back to the nearest free one and says so', () => {
    const three = caps(['basic', 'intermediate', 'hard']);
    expect(resolveLevelDifficulty(three, 'easy', onlyBasicFree)).toEqual({ difficultyId: 'basic', fellBack: false });
    expect(resolveLevelDifficulty(three, 'medium', onlyBasicFree)).toEqual({ difficultyId: 'basic', fellBack: true });
    expect(resolveLevelDifficulty(three, 'hard', onlyBasicFree)).toEqual({ difficultyId: 'basic', fellBack: true });
    // Only "hard" locked: hard falls back to the nearest easier one.
    expect(resolveLevelDifficulty(three, 'hard', (id) => id === 'hard')).toEqual({ difficultyId: 'intermediate', fellBack: true });
  });
});

describe('personal choice storage', () => {
  afterEach(() => localStorage.clear());

  it('remembers grade and level per user and ignores garbage', () => {
    expect(readPersonalChoice('u1')).toBeNull();
    writePersonalChoice('u1', { gradeId: 3, level: 'hard' });
    expect(readPersonalChoice('u1')).toEqual({ gradeId: 3, level: 'hard' });
    expect(readPersonalChoice(null)).toBeNull();
    localStorage.setItem(personalChoiceKey('u2'), JSON.stringify({ gradeId: 2, level: 'extreme' }));
    expect(readPersonalChoice('u2')).toEqual({ gradeId: 2, level: null });
    localStorage.setItem(personalChoiceKey('u3'), '{nope');
    expect(readPersonalChoice('u3')).toBeNull();
  });

  it('builds the start path, without a level when none was picked', () => {
    expect(personalStartPath({ gradeId: 1, level: 'hard' })).toBe('/exam?start=personal&grade=1&level=hard');
    expect(personalStartPath({ gradeId: 4, level: null })).toBe('/exam?start=personal&grade=4');
  });
});

describe('the level really reaches generateQuestions, for every grade', () => {
  afterEach(() => vi.restoreAllMocks());

  const stub: TrainingQuestion<unknown>[] = [{ id: 'q', answer: 'a' } as unknown as TrainingQuestion<unknown>];

  function passedDifficulty(activityId: string, level: (typeof PRACTICE_LEVELS)[number], locked: (id: string) => boolean) {
    const activity = getTrainingActivity(activityId)!;
    const spy = vi.spyOn(activity, 'generateQuestions').mockReturnValue(stub);
    createTrainingGenerator(locked, level)(activityId, 1);
    const id = spy.mock.calls[0][0].difficultyId;
    spy.mockRestore();
    return id;
  }

  const byGrade = getExamGrades().map((gradeId) => ({
    gradeId,
    activityIds: getExamTopics(gradeId).flatMap((topic) => topic.activities.map((activity) => activity.id)),
  }));

  it.each(byGrade)('grade $gradeId: easy and hard differ wherever the activity has several levels; single levels do not break', ({ activityIds }) => {
    let multi = 0;
    for (const id of activityIds) {
      const { difficulties } = getTrainingActivity(id)!.capabilities;
      const easy = passedDifficulty(id, 'easy', free);
      const hard = passedDifficulty(id, 'hard', free);
      expect(difficulties.map((d) => d.id)).toContain(easy ?? '');
      if (difficulties.length > 1) {
        multi += 1;
        expect(easy).toBe(difficulties[0].id);
        expect(hard).toBe(difficulties[difficulties.length - 1].id);
        expect(easy).not.toBe(hard);
        expect(passedDifficulty(id, 'medium', free)).not.toBe(easy);
      }
      // On the free plan nothing locked is ever passed, whatever the level.
      for (const level of PRACTICE_LEVELS) {
        const served = passedDifficulty(id, level, onlyBasicFree);
        if (difficulties.length > 0) expect(onlyBasicFree(served ?? '')).toBe(false);
      }
    }
    expect(multi).toBeGreaterThan(0);
  });

  it('reports a fallback only when a locked level was replaced', () => {
    const id = byGrade[0].activityIds[0];
    vi.spyOn(getTrainingActivity(id)!, 'generateQuestions').mockReturnValue(stub);
    const fallback = vi.fn();
    createTrainingGenerator(onlyBasicFree, 'hard', fallback)(id, 1);
    createTrainingGenerator(onlyBasicFree, 'easy', fallback)(id, 1);
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('without a level the default difficulty is used, as before', () => {
    const id = byGrade[0].activityIds[0];
    const activity = getTrainingActivity(id)!;
    const spy = vi.spyOn(activity, 'generateQuestions').mockReturnValue(stub);
    createTrainingGenerator(free)(id, 1);
    expect(spy.mock.calls[0][0].difficultyId).toBe(activity.capabilities.defaultDifficultyId);
  });

  it('documents the single-level activities per grade (a level choice does nothing there)', () => {
    const single = byGrade.map(({ gradeId, activityIds }) => ({
      gradeId,
      single: activityIds.filter((id) => getTrainingActivity(id)!.capabilities.difficulties.length <= 1),
    }));
    // Printed for the design note; the assertion keeps it honest: every grade has some level-aware activities.
    console.log(JSON.stringify(single.map((s) => [s.gradeId, s.single.length])));
    for (const { gradeId, activityIds } of byGrade) {
      expect(activityIds.length, `grade ${gradeId}`).toBeGreaterThan(0);
    }
  });
});

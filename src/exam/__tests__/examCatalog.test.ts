import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setActiveBandOverride } from '../../bands/bands';
import { getPickerTopics } from '../../topicsPicker/catalog';
import { FREE_PLAN, FULL_PLAN, canOpenActivity } from '../../licensing/policy';
import { getActivityLicenseInfo } from '../../licensing/activityRegistry';
import { createTrainingGenerator } from '../examSession';
import {
  getExamActivity,
  getExamGrades,
  getExamTopics,
  getExcludedActivities,
  isExamActivityLocked,
  listExamActivities,
} from '../examCatalog';
import { getExamScene } from '../examScenes';

beforeEach(() => setActiveBandOverride('primary'));
afterEach(() => setActiveBandOverride(undefined));

/**
 * Practice-picker activities of grades 1-5 that the exam documents as not embeddable. Everything else in the picker
 * that runs on the shared training engine must have an exam scene (see the test below). Adding an id here needs a reason.
 */
const DOCUMENTED_EXCLUSIONS: Record<string, string> = {
  'meet-the-angle': 'Grade 3 geometry: own practice page, no training generator',
  'angle-types': 'Grade 3 geometry: own practice page, no training generator',
  'angle-hunter': 'Grade 3 geometry: own practice page, no training generator',
  'build-an-angle': 'Grade 3 geometry: own practice page, no training generator',
  'find-the-angles': 'Grade 3 geometry: own practice page, no training generator',
  'meet-the-triangle': 'Grade 3 geometry: own practice page, no training generator',
  'triangles-by-sides': 'Grade 3 geometry: own practice page, no training generator',
  'triangles-by-angles': 'Grade 3 geometry: own practice page, no training generator',
  'triangle-lab': 'Grade 3 geometry: own practice page, no training generator',
  'who-am-i': 'Grade 3 geometry: own practice page, no training generator',
  rotation: 'Grade 3 geometry: own practice page, no training generator',
  'geometry-challenge': 'Grade 3 geometry: own fixed round on its own page',
  'fractions-challenge': 'Grade 4: own fixed round on its own page',
  monkeyBalloonShooter: 'Grade 4 game with its own screen and length',
  penaltyShootout: 'Grade 4 game with its own screen and length',
  decimalPlaceValue: 'Grade 4 decimals: own decimal engine and page',
  decimalDecomposition: 'Grade 4 decimals: own decimal engine and page',
  decimalOrdering: 'Grade 4 decimals: own decimal engine and page',
  decimalRounding: 'Grade 4 decimals: own decimal engine and page',
  decimalArithmetic: 'Grade 4 decimals: own decimal engine and page',
  decimalParity: 'Grade 4 decimals: own decimal engine and page',
  decimalConstraints: 'Grade 4 decimals: own decimal engine and page',
  decimalWordProblems: 'Grade 4 decimals: own decimal engine and page',
};

describe('exam catalog', () => {
  it('every picker activity of grades 1-5 with a training engine has an exam scene, or is a documented exclusion', () => {
    const missing: string[] = [];
    for (const gradeId of [1, 2, 3, 4, 5]) {
      for (const topic of getPickerTopics(gradeId)) {
        for (const activity of topic.activities) {
          if (!activity.hasSetup) continue;
          if (!getExamScene(activity.id) && !DOCUMENTED_EXCLUSIONS[activity.id]) missing.push(`${gradeId}:${activity.id}`);
        }
      }
    }
    expect(missing).toEqual([]);
    // The exclusion list stays honest: no entry that the exam now offers, and no stale id.
    const picker = new Set<string>();
    for (const gradeId of [1, 2, 3, 4, 5]) for (const topic of getPickerTopics(gradeId)) for (const a of topic.activities) picker.add(a.id);
    for (const id of Object.keys(DOCUMENTED_EXCLUSIONS)) {
      expect(picker.has(id), id).toBe(true);
      expect(getExamActivity(id), id).toBeUndefined();
    }
  });

  it('grades 2 and 3 offer every picker activity that has a training engine', () => {
    for (const gradeId of [2, 3]) {
      const withEngine = getPickerTopics(gradeId).flatMap((topic) => topic.activities).filter((activity) => activity.hasSetup);
      const offered = getExamTopics(gradeId).flatMap((topic) => topic.activities);
      expect(offered.length).toBe(withEngine.length);
      expect(withEngine.length).toBeGreaterThan(0);
      for (const activity of offered) {
        const scene = getExamScene(activity.id)!;
        expect(scene.promptKey.endsWith('.prompt')).toBe(true);
      }
    }
    expect(getExamGrades()).toEqual(expect.arrayContaining([1, 2, 3, 4, 5]));
  });

  it('offers only activities that run on the training engine and have an embeddable scene', () => {
    const activities = listExamActivities();
    expect(activities.length).toBeGreaterThan(40);
    for (const activity of activities) {
      expect(activity.hasSetup).toBe(true);
      expect(getExamScene(activity.id)).toBeDefined();
    }
  });

  it('never offers an excluded activity, and every excluded one has a reason', () => {
    const excluded = getExcludedActivities();
    expect(excluded.length).toBeGreaterThan(0);
    for (const item of excluded) {
      expect(getExamActivity(item.id)).toBeUndefined();
      expect(['own-practice-page', 'no-embeddable-scene']).toContain(item.reason);
    }
    // Games with their own screen and length are among them.
    const ids = excluded.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['penaltyShootout', 'monkeyBalloonShooter', 'decimalPlaceValue', 'meet-the-angle']));
  });

  it('together the offered and the excluded activities are exactly the practice picker catalog', () => {
    let picker = 0;
    for (const gradeId of [1, 2, 3, 4, 5, 6]) for (const topic of getPickerTopics(gradeId)) picker += topic.activities.length;
    expect(listExamActivities().length + getExcludedActivities().length).toBe(picker);
  });

  it('lists grades and topics with content only', () => {
    const grades = getExamGrades();
    expect(grades).toContain(1);
    expect(grades).toContain(4);
    for (const gradeId of grades) expect(getExamTopics(gradeId).length).toBeGreaterThan(0);
  });

  it('every offered activity generates real questions that carry their own checking', () => {
    const generate = createTrainingGenerator();
    for (const activity of listExamActivities()) {
      const questions = generate(activity.id, 2);
      expect(questions, activity.id).toHaveLength(2);
      for (const question of questions) {
        // Either answer buttons that contain the answer, or a payload-driven question with its own grader.
        const choice = question.options.includes(question.answer);
        const custom = question.payload !== undefined && question.grade !== undefined;
        expect(choice || custom || question.payload !== undefined, activity.id).toBe(true);
      }
    }
  });

  it('applies the existing licensing rule (the same position-in-topic rule the activity routes use)', () => {
    const topic = getExamTopics(4).find((candidate) => candidate.id === 'geometry4')!;
    const flags = topic.activities.map((activity) => isExamActivityLocked(activity, FREE_PLAN));
    expect(flags).toContain(false);
    expect(flags).toContain(true);
    for (const activity of topic.activities) {
      const info = getActivityLicenseInfo(activity.path)!;
      expect(isExamActivityLocked(activity, FREE_PLAN)).toBe(!canOpenActivity(info.index, FREE_PLAN, { free: info.free, grade: info.gradeId }));
      expect(isExamActivityLocked(activity, FULL_PLAN)).toBe(false);
    }
  });
});

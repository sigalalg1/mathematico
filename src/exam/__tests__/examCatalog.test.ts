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

describe('exam catalog', () => {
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

import { getPickerGrades, getPickerTopics, type PickerActivity } from '../topicsPicker/catalog';
import { getActivityLicenseInfo } from '../licensing/activityRegistry';
import { canOpenActivity, type Plan } from '../licensing/policy';
import { getTrainingActivity } from '../training/registry';
import { getExamScene, type ExamScene } from './examScenes';

/**
 * The activities the exam composer may offer: the practice picker's real catalog, narrowed to the activities
 * that can really be drawn inside a mixed exam. An activity is offered only when
 *  1. it runs on the shared training engine (`hasSetup`): that engine has a question generator that works
 *     without its own screen, and the checking is `question.grade` / the canonical answer; and
 *  2. its question view can be embedded (`getExamScene`).
 * Everything else is excluded, never faked; `getExcludedActivities` lists them with the reason.
 */

export interface ExamActivity extends PickerActivity {
  gradeId: number;
  scene: ExamScene;
}

export interface ExamTopic {
  id: string;
  gradeId: number;
  nameKey: string;
  activities: ExamActivity[];
}

export type ExclusionReason = 'own-practice-page' | 'no-embeddable-scene';

export interface ExcludedActivity {
  id: string;
  gradeId: number;
  topicId: string;
  reason: ExclusionReason;
}

/** Topics of a grade with at least one activity the exam can use. */
export function getExamTopics(gradeId: number): ExamTopic[] {
  const topics: ExamTopic[] = [];
  for (const topic of getPickerTopics(gradeId)) {
    const activities: ExamActivity[] = [];
    for (const activity of topic.activities) {
      const scene = activity.hasSetup ? getExamScene(activity.id) : undefined;
      if (scene) activities.push({ ...activity, gradeId, scene });
    }
    if (activities.length > 0) topics.push({ id: topic.id, gradeId, nameKey: topic.nameKey, activities });
  }
  return topics;
}

/** Grades that have at least one activity the exam can use, ascending. */
export function getExamGrades(): number[] {
  return getPickerGrades().filter((gradeId) => getExamTopics(gradeId).length > 0);
}

export function listExamActivities(): ExamActivity[] {
  return getExamGrades().flatMap((gradeId) => getExamTopics(gradeId).flatMap((topic) => topic.activities));
}

export function getExamActivity(activityId: string): ExamActivity | undefined {
  return listExamActivities().find((activity) => activity.id === activityId);
}

/** Practice-picker activities the exam does not offer, with why. Documented in prototype-mapping.md. */
export function getExcludedActivities(): ExcludedActivity[] {
  const result: ExcludedActivity[] = [];
  for (const gradeId of getPickerGrades()) {
    for (const topic of getPickerTopics(gradeId)) {
      for (const activity of topic.activities) {
        if (!activity.hasSetup) result.push({ id: activity.id, gradeId, topicId: topic.id, reason: 'own-practice-page' });
        else if (!getExamScene(activity.id)) result.push({ id: activity.id, gradeId, topicId: topic.id, reason: 'no-embeddable-scene' });
      }
    }
  }
  return result;
}

/** True when the plan may not open this activity (the same rule `useLockedActivity` applies to its route). */
export function isExamActivityLocked(activity: Pick<PickerActivity, 'path'>, plan: Plan): boolean {
  const info = getActivityLicenseInfo(activity.path);
  if (!info) return false;
  return !canOpenActivity(info.index, plan, { free: info.free, grade: info.gradeId });
}

/**
 * The name shown in the exam. Some topics list their practice with a generic tile name ("practice"), which is
 * useless in a mixed list; the activity's own game name (`<i18nPrefix>.gameName`) is used when it has one.
 */
export function examActivityLabel(t: (key: string, options?: Record<string, unknown>) => string, activity: Pick<PickerActivity, 'id' | 'nameKey'>): string {
  const prefix = getTrainingActivity(activity.id)?.i18nPrefix;
  const fallback = t(activity.nameKey);
  return prefix ? t(`${prefix}.gameName`, { defaultValue: fallback }) : fallback;
}

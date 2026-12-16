import type { Plan } from '../licensing/policy';
import { getExamGrades, getExamTopics, isExamActivityLocked } from './examCatalog';

/**
 * "האימון שלי" (my practice) of the primary home, built from the existing exam engine: a short mixed practice of
 * real activities from one grade, with feedback after each answer. No new content and no adaptive engine: the
 * activities are spread over the grade's topics, the first free activity of each.
 */

export const PERSONAL_QUESTION_COUNT = 5;

/** The grade to practise: the preferred one when it has exam content, else the first grade that does. */
export function personalPracticeGrade(preferred: number | null | undefined): number | null {
  const grades = getExamGrades();
  if (preferred !== null && preferred !== undefined && grades.includes(preferred)) return preferred;
  return grades[0] ?? null;
}

/** Up to `PERSONAL_QUESTION_COUNT` activity ids, spread evenly over the grade's topics, skipping locked ones. */
export function pickPersonalActivities(gradeId: number, plan: Plan): string[] {
  const candidates: string[] = [];
  for (const topic of getExamTopics(gradeId)) {
    const free = topic.activities.find((activity) => !isExamActivityLocked(activity, plan));
    if (free) candidates.push(free.id);
  }
  if (candidates.length <= PERSONAL_QUESTION_COUNT) return candidates;
  const picked: string[] = [];
  for (let i = 0; i < PERSONAL_QUESTION_COUNT; i += 1) {
    picked.push(candidates[Math.floor((i * candidates.length) / PERSONAL_QUESTION_COUNT)]);
  }
  return picked;
}

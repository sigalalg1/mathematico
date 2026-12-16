import { describe, expect, it } from 'vitest';
import { FULL_PLAN } from '../../licensing/policy';
import { getExamGrades } from '../examCatalog';
import { PERSONAL_QUESTION_COUNT, personalPracticeGrade, pickPersonalActivities } from '../personalPractice';

describe('personal practice', () => {
  it('uses the preferred grade when it has exam content, otherwise the first one', () => {
    const grades = getExamGrades();
    expect(personalPracticeGrade(grades[0])).toBe(grades[0]);
    expect(personalPracticeGrade(null)).toBe(grades[0]);
    expect(personalPracticeGrade(999)).toBe(grades[0]);
  });

  it('picks at most five distinct activities of the grade', () => {
    const grade = getExamGrades()[0];
    const ids = pickPersonalActivities(grade, FULL_PLAN);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(PERSONAL_QUESTION_COUNT);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

import { describe, expect, it } from 'vitest';
import {
  FREE_ACTIVITIES_PER_TOPIC,
  FREE_DIFFICULTIES,
  FREE_PLAN,
  FULL_PLAN,
  canOpenActivity,
  canUseDifficulty,
  gradeToAgeBand,
  isGradeLicensed,
  type Plan,
} from '../policy';

const NOW = new Date('2026-06-01T00:00:00Z');
const gradePlan = (grades: number[], validUntil: Date | null = null): Plan => ({ tier: 'full', grades, validUntil });

describe('constants', () => {
  it('matches the approved design', () => {
    expect(FREE_ACTIVITIES_PER_TOPIC).toBe(3);
    expect(FREE_DIFFICULTIES).toEqual(['basic']);
  });
});

describe('canOpenActivity', () => {
  it('opens the first three activities on the free plan and locks the rest', () => {
    expect([0, 1, 2].map((i) => canOpenActivity(i, FREE_PLAN))).toEqual([true, true, true]);
    expect(canOpenActivity(3, FREE_PLAN)).toBe(false);
    expect(canOpenActivity(40, FREE_PLAN)).toBe(false);
  });

  it('honours the per-activity free override', () => {
    expect(canOpenActivity(10, FREE_PLAN, { free: true })).toBe(true);
    expect(canOpenActivity(10, FREE_PLAN, { free: false })).toBe(false);
  });

  it('opens everything on the full plan', () => {
    expect(canOpenActivity(99, FULL_PLAN, { grade: 7, now: NOW })).toBe(true);
  });

  it('only opens licensed grades for a grade-limited plan', () => {
    const plan = gradePlan([4]);
    expect(canOpenActivity(9, plan, { grade: 4, now: NOW })).toBe(true);
    expect(canOpenActivity(9, plan, { grade: 7, now: NOW })).toBe(false);
    expect(canOpenActivity(1, plan, { grade: 7, now: NOW })).toBe(true);
  });

  it('treats an expired full plan as free', () => {
    const plan = gradePlan([4], new Date('2026-05-31T00:00:00Z'));
    expect(canOpenActivity(5, plan, { grade: 4, now: NOW })).toBe(false);
    expect(canOpenActivity(2, plan, { grade: 4, now: NOW })).toBe(true);
  });

  it('keeps a plan valid until its end date', () => {
    const plan = gradePlan([4], new Date('2026-06-02T00:00:00Z'));
    expect(canOpenActivity(5, plan, { grade: 4, now: NOW })).toBe(true);
  });
});

describe('canUseDifficulty', () => {
  it('allows only basic on the free plan', () => {
    expect(canUseDifficulty('basic', FREE_PLAN)).toBe(true);
    expect(canUseDifficulty('intermediate', FREE_PLAN)).toBe(false);
    expect(canUseDifficulty('advanced', FREE_PLAN)).toBe(false);
    expect(canUseDifficulty('hard', FREE_PLAN)).toBe(false);
  });

  it('allows every level on the full plan, but not once expired or for another grade', () => {
    expect(canUseDifficulty('advanced', FULL_PLAN, { now: NOW })).toBe(true);
    expect(canUseDifficulty('advanced', gradePlan([4], new Date('2026-01-01')), { grade: 4, now: NOW })).toBe(false);
    expect(canUseDifficulty('advanced', gradePlan([4]), { grade: 7, now: NOW })).toBe(false);
    expect(canUseDifficulty('basic', gradePlan([4]), { grade: 7, now: NOW })).toBe(true);
  });
});

describe('isGradeLicensed', () => {
  it('handles all, lists, free and expiry', () => {
    expect(isGradeLicensed(7, FULL_PLAN, NOW)).toBe(true);
    expect(isGradeLicensed(7, gradePlan([4, 7]), NOW)).toBe(true);
    expect(isGradeLicensed(5, gradePlan([4, 7]), NOW)).toBe(false);
    expect(isGradeLicensed(4, FREE_PLAN, NOW)).toBe(false);
    expect(isGradeLicensed(4, gradePlan([4], new Date('2020-01-01')), NOW)).toBe(false);
  });
});

describe('gradeToAgeBand', () => {
  it('maps grades to display bands', () => {
    expect([1, 2].map(gradeToAgeBand)).toEqual(['1-2', '1-2']);
    expect([3, 4, 5, 6].map(gradeToAgeBand)).toEqual(['3-6', '3-6', '3-6', '3-6']);
    expect([7, 8, 9].map(gradeToAgeBand)).toEqual(['7-9', '7-9', '7-9']);
    expect([10, 11, 12].map(gradeToAgeBand)).toEqual(['10-12', '10-12', '10-12']);
    expect(gradeToAgeBand(0)).toBeNull();
    expect(gradeToAgeBand(13)).toBeNull();
  });
});

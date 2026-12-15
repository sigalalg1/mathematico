/**
 * Pure licensing rules (stage 1). No React, no I/O: what a plan is allowed to
 * do is decided here and nowhere else, so the UI only asks questions.
 */

import { bandForGrade } from '../bands/bands';

export const FREE_ACTIVITIES_PER_TOPIC = 3;
export const FREE_DIFFICULTIES: readonly string[] = ['basic'];

export type PlanTier = 'free' | 'full';

export interface Plan {
  tier: PlanTier;
  /** Grades the plan unlocks, or `'all'`. */
  grades: number[] | 'all';
  /** `null` means it never expires. */
  validUntil: Date | null;
}

export const FREE_PLAN: Plan = { tier: 'free', grades: [], validUntil: null };
export const FULL_PLAN: Plan = { tier: 'full', grades: 'all', validUntil: null };

export type AgeBand = '1-2' | '3-6' | '7-9' | '10-12';

/** Display grouping only (graphics, copy). The unit of a licence is still the grade. */
export function gradeToAgeBand(grade: number): AgeBand | null {
  // Which app a grade belongs to comes from src/bands/bands.ts (single source of truth);
  // this only refines the primary app into its two display groups.
  const band = bandForGrade(grade);
  if (band === 'middle') return '7-9';
  if (band === 'primary') return grade <= 2 ? '1-2' : '3-6';
  return grade >= 10 && grade <= 12 ? '10-12' : null;
}

export interface PolicyContext {
  /** Grade of the thing being opened. When omitted, the plan's grade list is not consulted. */
  grade?: number;
  /** Injectable clock for expiry checks. */
  now?: Date;
}

/** A `full` plan that has run out behaves exactly like a free one. */
export function isPlanActive(plan: Plan, now: Date = new Date()): boolean {
  if (plan.tier !== 'full') return false;
  return plan.validUntil === null || plan.validUntil.getTime() > now.getTime();
}

export function isGradeLicensed(grade: number, plan: Plan, now: Date = new Date()): boolean {
  if (!isPlanActive(plan, now)) return false;
  return plan.grades === 'all' || plan.grades.includes(grade);
}

function hasFullAccess(plan: Plan, context: PolicyContext): boolean {
  const now = context.now ?? new Date();
  if (!isPlanActive(plan, now)) return false;
  if (context.grade === undefined) return true;
  return isGradeLicensed(context.grade, plan, now);
}

/**
 * Whether an activity may be opened. `indexInTopic` is its zero-based position
 * in the topic's registry order; the first `FREE_ACTIVITIES_PER_TOPIC` are free,
 * as is any activity explicitly flagged `free`.
 */
export function canOpenActivity(
  indexInTopic: number,
  plan: Plan,
  options: PolicyContext & { free?: boolean } = {},
): boolean {
  if (options.free === true) return true;
  if (indexInTopic >= 0 && indexInTopic < FREE_ACTIVITIES_PER_TOPIC) return true;
  return hasFullAccess(plan, options);
}

export function canUseDifficulty(difficultyId: string, plan: Plan, context: PolicyContext = {}): boolean {
  if (FREE_DIFFICULTIES.includes(difficultyId)) return true;
  return hasFullAccess(plan, context);
}

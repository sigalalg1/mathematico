import type { RandomSource } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import { getExamActivity } from './examCatalog';

/**
 * Pure logic of the exam composer: which activities are selected, which question counts are allowed, how the
 * questions are split between the activities, and the saved topic list. No React, no catalog access except the
 * live lookup used to validate a saved list.
 */

/** One exam never mixes more activities than this: a longer exam stops being a focused check. */
export const MAX_EXAM_ACTIVITIES = 20;

/** The lengths offered when they fit. An exam needs at least one question from every selected activity. */
export const COUNT_CHOICES: readonly number[] = [5, 10, 20];

/** Below this many answered questions an activity is not summarised ("not enough checked yet"). */
export const MIN_ANSWERED_FOR_SUMMARY = 3;

export type SelectionResult = { ids: string[]; changed: boolean; reason?: 'limit' };

/** Adds an activity (keeps order, no duplicates, respects the limit). Selections are never touched by filters. */
export function addActivity(ids: readonly string[], activityId: string): SelectionResult {
  if (ids.includes(activityId)) return { ids: [...ids], changed: false };
  if (ids.length >= MAX_EXAM_ACTIVITIES) return { ids: [...ids], changed: false, reason: 'limit' };
  return { ids: [...ids, activityId], changed: true };
}

export function removeActivity(ids: readonly string[], activityId: string): string[] {
  return ids.filter((id) => id !== activityId);
}

export function toggleActivity(ids: readonly string[], activityId: string): SelectionResult {
  return ids.includes(activityId) ? { ids: removeActivity(ids, activityId), changed: true } : addActivity(ids, activityId);
}

/**
 * Question counts allowed for this many selected activities: 5 / 10 / 20 where each activity still gets at
 * least one question. With more activities than 20 questions (not reachable with the selection limit, kept for
 * safety) the only length is one per activity.
 */
export function questionCountOptions(selectedCount: number): number[] {
  const fit = COUNT_CHOICES.filter((count) => count >= selectedCount);
  return fit.length > 0 ? [...fit] : [Math.max(1, selectedCount)];
}

/** The wanted count when it is allowed, else the smallest allowed one that is at least 10 (or the smallest). */
export function resolveExamCount(wanted: number | null | undefined, selectedCount: number): number {
  const options = questionCountOptions(selectedCount);
  if (wanted !== null && wanted !== undefined && options.includes(wanted)) return wanted;
  return options.find((count) => count >= 10) ?? options[0];
}

export interface SplitEntry {
  activityId: string;
  count: number;
}

export interface ExamSplit {
  entries: SplitEntry[];
  /** Questions every activity gets for sure. */
  base: number;
  /** Activities that get one extra question (the rest of the division), chosen by the seed. */
  extraIds: string[];
}

/**
 * The fair split: every selected activity gets the same number of questions; when the total does not divide
 * evenly, the left-over questions go one each to activities chosen by the (seeded) random source. Every
 * activity gets at least one, so the total must be at least the number of activities.
 */
export function planSplit(activityIds: readonly string[], total: number, random: RandomSource): ExamSplit {
  const n = activityIds.length;
  if (n === 0) return { entries: [], base: 0, extraIds: [] };
  const safeTotal = Math.max(total, n);
  const base = Math.floor(safeTotal / n);
  const extras = safeTotal - base * n;
  const extraIds = new Set(shuffle([...activityIds], random).slice(0, extras));
  return {
    entries: activityIds.map((activityId) => ({ activityId, count: base + (extraIds.has(activityId) ? 1 : 0) })),
    base,
    extraIds: activityIds.filter((id) => extraIds.has(id)),
  };
}

// --- the saved topic list --------------------------------------------------------------------------

export interface SavedExamList {
  activityIds: string[];
  count: number | null;
  /** True = feedback only at the end. */
  deferred: boolean;
}

const KEY_PREFIX = 'mathematico-exam-list';

export function savedListKey(userId: string | null | undefined): string {
  return `${KEY_PREFIX}:${userId ?? 'guest'}`;
}

export function readSavedList(userId: string | null | undefined): SavedExamList | null {
  try {
    const raw = localStorage.getItem(savedListKey(userId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value === null || typeof value !== 'object') return null;
    const record = value as Record<string, unknown>;
    if (!Array.isArray(record.activityIds)) return null;
    const activityIds = record.activityIds.filter((id): id is string => typeof id === 'string');
    return {
      activityIds: [...new Set(activityIds)],
      count: typeof record.count === 'number' && Number.isFinite(record.count) ? record.count : null,
      deferred: record.deferred !== false,
    };
  } catch {
    return null;
  }
}

/** Returns false when the browser would not store it (the caller says so instead of pretending it saved). */
export function writeSavedList(userId: string | null | undefined, list: SavedExamList): boolean {
  try {
    localStorage.setItem(savedListKey(userId), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export interface RestoredList {
  activityIds: string[];
  /** How many saved items no longer exist in the live catalog (removed or no longer usable in an exam). */
  dropped: number;
  count: number | null;
  deferred: boolean;
}

/** Validates a saved list against the live exam catalog: stale items are dropped and counted, never trusted. */
export function restoreSavedList(saved: SavedExamList): RestoredList {
  const live = saved.activityIds.filter((id) => getExamActivity(id) !== undefined).slice(0, MAX_EXAM_ACTIVITIES);
  return { activityIds: live, dropped: saved.activityIds.length - live.length, count: saved.count, deferred: saved.deferred };
}

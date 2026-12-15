import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setActiveBandOverride } from '../../bands/bands';
import { seededRandom } from '../../utils/random';
import {
  MAX_EXAM_ACTIVITIES,
  addActivity,
  planSplit,
  questionCountOptions,
  readSavedList,
  removeActivity,
  resolveExamCount,
  restoreSavedList,
  savedListKey,
  toggleActivity,
  writeSavedList,
} from '../examComposer';
import { getExamTopics } from '../examCatalog';

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(() => setActiveBandOverride(undefined));

describe('selection', () => {
  it('keeps selections from several grades and never changes them on its own', () => {
    const g1 = getExamTopics(1)[0].activities[0].id;
    const g4 = getExamTopics(4)[0].activities[0].id;
    let ids: string[] = [];
    ids = addActivity(ids, g1).ids;
    ids = addActivity(ids, g4).ids;
    expect(ids).toEqual([g1, g4]);
    // Adding the same one again changes nothing; removing one leaves the rest in order.
    expect(addActivity(ids, g1).changed).toBe(false);
    expect(removeActivity(ids, g1)).toEqual([g4]);
    expect(toggleActivity(ids, g4).ids).toEqual([g1]);
  });

  it('stops at the limit and says why', () => {
    const ids = Array.from({ length: MAX_EXAM_ACTIVITIES }, (_, i) => `a${i}`);
    const result = addActivity(ids, 'extra');
    expect(result.changed).toBe(false);
    expect(result.reason).toBe('limit');
    expect(result.ids).toHaveLength(MAX_EXAM_ACTIVITIES);
  });
});

describe('question count', () => {
  it('offers 5/10/20 where each selected activity still gets a question', () => {
    expect(questionCountOptions(1)).toEqual([5, 10, 20]);
    expect(questionCountOptions(5)).toEqual([5, 10, 20]);
    expect(questionCountOptions(6)).toEqual([10, 20]);
    expect(questionCountOptions(11)).toEqual([20]);
    expect(questionCountOptions(20)).toEqual([20]);
    expect(questionCountOptions(25)).toEqual([25]);
  });

  it('keeps a wanted count only when it is allowed, else the nearest sensible one', () => {
    expect(resolveExamCount(5, 3)).toBe(5);
    expect(resolveExamCount(5, 8)).toBe(10);
    expect(resolveExamCount(null, 2)).toBe(10);
    expect(resolveExamCount(10, 12)).toBe(20);
  });
});

describe('fair split', () => {
  const ids = ['a', 'b', 'c'];

  it('gives every activity the same number and hands left-overs out one each', () => {
    const even = planSplit(ids, 9, seededRandom(1));
    expect(even.entries.map((entry) => entry.count)).toEqual([3, 3, 3]);
    expect(even.extraIds).toEqual([]);

    const uneven = planSplit(ids, 10, seededRandom(1));
    expect(uneven.base).toBe(3);
    expect(uneven.entries.reduce((sum, entry) => sum + entry.count, 0)).toBe(10);
    expect(uneven.extraIds).toHaveLength(1);
    for (const entry of uneven.entries) expect(entry.count).toBe(3 + (uneven.extraIds.includes(entry.activityId) ? 1 : 0));
  });

  it('always gives at least one question to each activity and is reproducible for a seed', () => {
    const tight = planSplit(ids, 3, seededRandom(7));
    expect(tight.entries.every((entry) => entry.count === 1)).toBe(true);
    expect(planSplit(ids, 3, seededRandom(7))).toEqual(tight);
    expect(planSplit(ids, 11, seededRandom(5))).toEqual(planSplit(ids, 11, seededRandom(5)));
    // Never fewer than one each, even when asked for less.
    expect(planSplit(ids, 1, seededRandom(1)).entries.every((entry) => entry.count >= 1)).toBe(true);
  });

  it('varies who gets the extra question with the seed', () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) winners.add(planSplit(ids, 10, seededRandom(seed)).extraIds[0]);
    expect(winners.size).toBeGreaterThan(1);
  });
});

describe('saved list', () => {
  it('saves per user or guest and restores it', () => {
    const [first, second] = getExamTopics(1)[0].activities;
    expect(writeSavedList(null, { activityIds: [first.id, second.id], count: 10, deferred: false })).toBe(true);
    expect(localStorage.getItem(savedListKey(null))).not.toBeNull();
    expect(readSavedList('user-1')).toBeNull();
    const saved = readSavedList(null)!;
    expect(saved).toEqual({ activityIds: [first.id, second.id], count: 10, deferred: false });
    expect(restoreSavedList(saved)).toEqual({ activityIds: [first.id, second.id], dropped: 0, count: 10, deferred: false });
  });

  it('drops items that are no longer in the live catalog and counts them', () => {
    const live = getExamTopics(4)[0].activities[0].id;
    const restored = restoreSavedList({ activityIds: ['removed-activity', live, 'penaltyShootout'], count: 5, deferred: true });
    expect(restored.activityIds).toEqual([live]);
    expect(restored.dropped).toBe(2);
  });

  it('ignores damaged storage instead of throwing', () => {
    localStorage.setItem(savedListKey(null), '{not json');
    expect(readSavedList(null)).toBeNull();
    localStorage.setItem(savedListKey(null), JSON.stringify({ activityIds: [1, 'x', 'x'], count: 'many' }));
    expect(readSavedList(null)).toEqual({ activityIds: ['x'], count: null, deferred: true });
  });
});

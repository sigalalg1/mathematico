import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setActiveBandOverride } from '../../bands/bands';
import { getTrainingActivity } from '../../training/registry';
import { findGame } from '../../data/games';
import {
  buildStartPath,
  findPickerChoice,
  getPickerGrades,
  getPickerTopics,
  locateActivity,
  resolveCount,
  resolveRequestedActivity,
  topicsPathForActivity,
  type PickerActivity,
} from '../catalog';
import { lastChoicesKey, readLastChoices, writeLastChoices } from '../lastChoices';
import { filterTopicActivities, matchesQuery, normalizeSearch } from '../search';

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(() => setActiveBandOverride(undefined));

describe('topic -> activity mapping', () => {
  it('offers only primary grades that really have practice', () => {
    const grades = getPickerGrades();
    expect(grades.length).toBeGreaterThan(0);
    for (const grade of grades) {
      expect(grade).toBeGreaterThanOrEqual(1);
      expect(grade).toBeLessThanOrEqual(6);
      expect(getPickerTopics(grade).length).toBeGreaterThan(0);
    }
  });

  it('every offered topic has at least one activity with a route, and none is a lesson', () => {
    for (const grade of getPickerGrades()) {
      for (const topic of getPickerTopics(grade)) {
        expect(topic.activities.length).toBeGreaterThan(0);
        for (const activity of topic.activities) {
          expect(activity.path.startsWith('/grade/')).toBe(true);
          expect(activity.path).not.toMatch(/\/(learn|lesson)$/);
          expect(activity.topicId).toBe(topic.id);
        }
      }
    }
  });

  it('activity ids are unique inside a topic', () => {
    for (const grade of getPickerGrades()) {
      for (const topic of getPickerTopics(grade)) {
        const ids = topic.activities.map((activity) => activity.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('question counts come from the real training capabilities, defaulting to 10 where allowed', () => {
    let withCounts = 0;
    for (const grade of getPickerGrades()) {
      for (const topic of getPickerTopics(grade)) {
        for (const activity of topic.activities) {
          const capabilities = getTrainingActivity(activity.id)?.capabilities;
          if (!capabilities) {
            expect(activity.counts).toEqual([]);
            expect(activity.hasSetup).toBe(false);
            continue;
          }
          withCounts += 1;
          expect(activity.counts).toEqual(capabilities.questionCounts);
          expect(activity.defaultCount).toBe(capabilities.questionCounts.includes(10) ? 10 : capabilities.defaultQuestionCount);
        }
      }
    }
    expect(withCounts).toBeGreaterThan(5);
  });

  it('lists the real multiplication activities of grade 4', () => {
    const multiplication = getPickerTopics(4).find((topic) => topic.id === 'multiplication');
    expect(multiplication?.activities.map((activity) => activity.id)).toEqual(['multiplicationTables', 'monkeyBalloonShooter', 'basketballMonkey']);
    expect(findGame('multiplicationTables')?.path).toBe(multiplication?.activities[0].path);
  });

  it('the Grade 1 add/subtract-to-20 topic starts at its practice route, not at the lesson', () => {
    const topic = getPickerTopics(1).find((entry) => entry.id === 'grade1AddSubTo20');
    expect(topic?.activities).toHaveLength(1);
    expect(topic?.activities[0].path).toBe('/grade/1/add-subtract-to-20/practice');
    expect(topic?.activities[0].hasSetup).toBe(true);
  });

  it('never exposes hidden topics', () => {
    const ids = getPickerTopics(4).map((topic) => topic.id);
    expect(ids).not.toContain('divisionWithRemainder');
    expect(ids).not.toContain('simpleFractions');
  });

  it('finds the grade of a stored game id', () => {
    expect(locateActivity('multiplicationTables')).toEqual({ gradeId: 4, topicId: 'multiplication' });
    expect(locateActivity('no-such-game')).toBeUndefined();
  });

  it('resolves a choice, falling back to the first activity for an unknown one', () => {
    const choice = findPickerChoice(4, 'multiplication', 'basketballMonkey');
    expect(choice?.activity.id).toBe('basketballMonkey');
    expect(findPickerChoice(4, 'multiplication', 'nope')?.activity.id).toBe('multiplicationTables');
    expect(findPickerChoice(4, 'nope', null)).toBeUndefined();
    expect(findPickerChoice(2, 'multiplication', null)).toBeUndefined();
  });
});

describe('activity deep link', () => {
  it('builds and resolves ?activity=<id> to grade, topic and activity', () => {
    expect(topicsPathForActivity('basketballMonkey')).toBe('/topics?activity=basketballMonkey');
    const resolved = resolveRequestedActivity('basketballMonkey');
    expect(resolved?.gradeId).toBe(4);
    expect(resolved?.topic.id).toBe('multiplication');
    expect(resolved?.activity.id).toBe('basketballMonkey');
  });

  it('ignores unknown, empty or missing ids', () => {
    expect(resolveRequestedActivity('nope')).toBeUndefined();
    expect(resolveRequestedActivity('')).toBeUndefined();
    expect(resolveRequestedActivity(null)).toBeUndefined();
    expect(topicsPathForActivity('nope')).toBeUndefined();
  });
});

describe('count and start path', () => {
  const trained: PickerActivity = {
    id: 'a', topicId: 't', path: '/grade/4/x', nameKey: 'k', counts: [5, 10, 20], defaultCount: 10, hasSetup: true,
    difficulties: [{ id: 'basic', labelKey: 'a' }, { id: 'hard', labelKey: 'b' }], defaultDifficultyId: 'basic',
  };
  const plain: PickerActivity = { ...trained, counts: [], defaultCount: null, hasSetup: false, difficulties: [], defaultDifficultyId: null };

  it('keeps an allowed count and falls back otherwise', () => {
    expect(resolveCount(trained, 20)).toBe(20);
    expect(resolveCount(trained, 7)).toBe(10);
    expect(resolveCount(trained, null)).toBe(10);
    expect(resolveCount(plain, 10)).toBeNull();
  });

  it('starts a training activity straight away with the chosen count, or opens the setup screen', () => {
    expect(buildStartPath(trained, 20)).toBe('/grade/4/x?count=20&start=1');
    expect(buildStartPath(trained, 20, { difficultyId: 'hard' })).toBe('/grade/4/x?count=20&difficulty=hard&start=1');
    expect(buildStartPath(trained, 20, { difficultyId: 'nope' })).toBe('/grade/4/x?count=20&start=1');
    expect(buildStartPath(trained, 20, { withSetup: true })).toBe('/grade/4/x?count=20');
  });

  it('opens an activity that sets its own length at its plain route', () => {
    expect(buildStartPath(plain, null)).toBe('/grade/4/x');
  });
});

describe('search', () => {
  it('normalises whitespace, case, points and quote marks', () => {
    expect(normalizeSearch('  חילוק   עם\tשארית ')).toBe('חילוק עם שארית');
    expect(normalizeSearch('כיתה א׳')).toBe(normalizeSearch("כיתה א'"));
    expect(normalizeSearch('שָׁלוֹם')).toBe('שלום');
    expect(normalizeSearch('Fractions')).toBe('fractions');
  });

  it('matches every word, in any order; an empty query matches all', () => {
    // Full and defective spelling find each other.
    expect(matchesQuery('גיאומטריה', 'גאומטריה')).toBe(true);
    expect(matchesQuery('גאומטריה', 'גיאומטריה')).toBe(true);
    expect(matchesQuery('גאומטרה', 'גיאומטריה')).toBe(true);
    expect(matchesQuery('חילוק', 'חלוק עם שארית')).toBe(true);
    expect(matchesQuery('גיאומטריה', 'חשבון')).toBe(false);
    expect(matchesQuery('', 'כל דבר')).toBe(true);
    expect(matchesQuery('   ', 'כל דבר')).toBe(true);
    expect(matchesQuery('שארית  חילוק', 'חילוק עם שארית')).toBe(true);
    expect(matchesQuery('שברים חילוק', 'חילוק עם שארית')).toBe(false);
  });

  it('matches a topic by its own name (all activities stay) or by an activity name (only those)', () => {
    const topic = { topicName: 'כפל', activities: [{ activity: 'a', name: 'לוח הכפל' }, { activity: 'b', name: 'כדורסל קופים' }] };
    expect(filterTopicActivities('כפל', topic)).toEqual(['a', 'b']);
    expect(filterTopicActivities('קופים', topic)).toEqual(['b']);
    expect(filterTopicActivities('שברים', topic)).toBeNull();
  });
});

describe('last choices', () => {
  it('round-trips per user, separately from the guest', () => {
    writeLastChoices(null, { gradeId: 4, topicId: 'multiplication', activityId: 'basketballMonkey', count: 20 });
    writeLastChoices('u1', { gradeId: 2, topicId: null, activityId: null, count: null });
    expect(readLastChoices(null)).toEqual({ gradeId: 4, topicId: 'multiplication', activityId: 'basketballMonkey', count: 20, difficulties: {} });
    expect(readLastChoices('u1')?.gradeId).toBe(2);
    expect(readLastChoices('u2')).toBeNull();
    expect(lastChoicesKey(null)).not.toBe(lastChoicesKey('u1'));
  });

  it('ignores corrupt or malformed storage', () => {
    localStorage.setItem(lastChoicesKey(null), '{not json');
    expect(readLastChoices(null)).toBeNull();
    localStorage.setItem(lastChoicesKey(null), JSON.stringify({ gradeId: 'x' }));
    expect(readLastChoices(null)).toBeNull();
    localStorage.setItem(lastChoicesKey(null), JSON.stringify({ gradeId: 3, topicId: 5, count: 'a' }));
    expect(readLastChoices(null)).toEqual({ gradeId: 3, topicId: null, activityId: null, count: null, difficulties: {} });
  });
});

import { describe, expect, it } from 'vitest';
import { buildResults, levelOf, RESULTS_RULES, validPast, type ActivityResolver } from '../results';

// Wednesday 2026-12-16 12:00 local; the week started Sunday 2026-12-13.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).toISOString();
const s = (gameId: string, completedAt: string | null, questionsCount: number, correctCount: number) => ({
  gameId,
  completedAt,
  questionsCount,
  correctCount,
});
const resolve: ActivityResolver = (id) => {
  if (id === 'a1' || id === 'a2') return { gradeId: 2, topicId: 'topicA' };
  if (id === 'b1') return { gradeId: 2, topicId: 'topicB' };
  if (id === 'c1') return { gradeId: 3, topicId: 'topicC' };
  return undefined;
};

describe('levelOf', () => {
  it('needs sessions and a sample before it says anything', () => {
    expect(levelOf(1, 20, 1)).toBe('notEnough');
    expect(levelOf(2, 9, 1)).toBe('notEnough');
    expect(levelOf(2, 10, null)).toBe('notEnough');
  });
  it('uses the thresholds inclusively', () => {
    expect(levelOf(2, 20, RESULTS_RULES.strongAt)).toBe('strong');
    expect(levelOf(2, 20, 0.8499)).toBe('onTheWay');
    expect(levelOf(2, 20, RESULTS_RULES.onTheWayAt)).toBe('onTheWay');
    expect(levelOf(2, 20, 0.5999)).toBe('learning');
  });
});

describe('results: empty and bad data', () => {
  it('handles no data at all', () => {
    const { effort, standing } = buildResults([], [], resolve, NOW);
    expect(effort.sessions).toBe(0);
    expect(effort.streak).toBe(0);
    expect(effort.daysThisWeek).toBe(0);
    expect(effort.week).toHaveLength(7);
    expect(effort.highlight.kind).toBe('none');
    expect(standing.grades).toEqual([]);
    expect(standing.strongest).toEqual([]);
  });

  it('ignores malformed and future records and counts unknown ids apart', () => {
    const { effort, standing } = buildResults(
      [
        s('a1', 'not a date', 10, 10),
        s('a1', null, 10, 10),
        s('a1', at(2026, 12, 20), 10, 10),
        s('a1', at(2026, 12, 15), Number.NaN, 5),
        s('zzz', at(2026, 12, 15), 10, 10),
        s('a1', at(2026, 12, 15), 10, 99),
      ],
      [{ completedAt: 'bad', totalDurationMs: 5000 }],
      resolve,
      NOW,
    );
    expect(effort.sessions).toBe(3);
    expect(effort.exercises).toBe(20);
    expect(effort.timedSessions).toBe(0);
    expect(standing.unmappedSessions).toBe(1);
    // correct is clamped to answered; NaN counts as 0 answered and is not part of any sample
    expect(standing.topics[0].answered).toBe(10);
    expect(standing.topics[0].correct).toBe(10);
    expect(standing.topics[0].level).toBe('notEnough');
  });

  it('survives non-array input', () => {
    const { effort } = buildResults(null as never, undefined as never, resolve, NOW);
    expect(effort.sessions).toBe(0);
  });

  it('validPast keeps a few minutes of clock skew', () => {
    const slightlyAhead = new Date(NOW.getTime() + 60_000).toISOString();
    expect(validPast([{ completedAt: slightlyAhead }], NOW)).toHaveLength(1);
  });
});

describe('results: effort', () => {
  it('one session is one day, a streak of one, and a week strip with today marked', () => {
    const { effort } = buildResults([s('a1', at(2026, 12, 16, 9), 10, 8)], [], resolve, NOW);
    expect(effort.daysThisWeek).toBe(1);
    expect(effort.streak).toBe(1);
    expect(effort.highlight.kind).toBe('oneDay');
    expect(effort.week.map((day) => day.practiced)).toEqual([false, false, false, true, false, false, false]);
    expect(effort.week[3].isToday).toBe(true);
    expect(effort.week[4].isFuture).toBe(true);
    expect(effort.week[2].isFuture).toBe(false);
  });

  it('a streak survives an empty today and breaks after a gap', () => {
    const yesterdayRun = buildResults(
      [s('a1', at(2026, 12, 15), 5, 5), s('a1', at(2026, 12, 14), 5, 5), s('a1', at(2026, 12, 13), 5, 5), s('a1', at(2026, 12, 10), 5, 5)],
      [],
      resolve,
      NOW,
    );
    expect(yesterdayRun.effort.streak).toBe(3);
    expect(yesterdayRun.effort.highlight.kind).toBe('streak');
    const gap = buildResults([s('a1', at(2026, 12, 14), 5, 5)], [], resolve, NOW);
    expect(gap.effort.streak).toBe(0);
  });

  it('counts the streak across a month boundary', () => {
    const now = new Date(2026, 0, 2, 12);
    const { effort } = buildResults(
      [s('a1', at(2026, 1, 2), 5, 5), s('a1', at(2026, 1, 1), 5, 5), s('a1', at(2025, 12, 31), 5, 5)],
      [],
      resolve,
      now,
    );
    expect(effort.streak).toBe(3);
  });

  it('time comes only from timed results and a timed round marks its day', () => {
    const { effort } = buildResults([], [{ completedAt: at(2026, 12, 14), totalDurationMs: 90_000 }, { completedAt: at(2026, 12, 1), totalDurationMs: 30_000 }], resolve, NOW);
    expect(effort.timedMsTotal).toBe(120_000);
    expect(effort.timedMsThisWeek).toBe(90_000);
    expect(effort.timedSessions).toBe(2);
    expect(effort.daysThisWeek).toBe(1);
  });

  it('highlight depends on days this week', () => {
    const days = (n: number) =>
      Array.from({ length: n }, (_, i) => s('a1', at(2026, 12, 13 + i), 5, 5));
    expect(buildResults(days(2), [], resolve, NOW).effort.highlight.kind).toBe('someDays');
    // 3 consecutive days to today = streak wins
    expect(buildResults(days(4), [], resolve, NOW).effort.highlight.kind).toBe('streak');
  });
});

describe('results: knowledge standing', () => {
  it('one session never gets a level', () => {
    const { standing } = buildResults([s('a1', at(2026, 12, 15), 20, 20)], [], resolve, NOW);
    expect(standing.topics[0].level).toBe('notEnough');
    expect(standing.grades[0].level).toBe('notEnough');
    expect(standing.strongest).toEqual([]);
  });

  it('derives strong / on the way / learning from the recent sample', () => {
    const { standing } = buildResults(
      [
        s('a1', at(2026, 12, 15), 10, 10),
        s('a2', at(2026, 12, 14), 10, 9),
        s('b1', at(2026, 12, 15), 10, 7),
        s('b1', at(2026, 12, 14), 10, 6),
        s('c1', at(2026, 12, 15), 10, 4),
        s('c1', at(2026, 12, 14), 10, 5),
      ],
      [],
      resolve,
      NOW,
      { 2: 6, 3: 4 },
    );
    const level = (id: string) => standing.topics.find((topic) => topic.topicId === id)?.level;
    expect(level('topicA')).toBe('strong');
    expect(level('topicB')).toBe('onTheWay');
    expect(level('topicC')).toBe('learning');
    expect(standing.strongest.map((topic) => topic.topicId)).toEqual(['topicA']);
    expect(standing.revisit.map((topic) => topic.topicId)).toEqual(['topicC']);
    const grade2 = standing.grades.find((grade) => grade.gradeId === 2)!;
    expect(grade2.topicsTotal).toBe(6);
    expect(grade2.topicsWithLevel).toBe(2);
    // pooled recent accuracy: (19 + 13) / 40
    expect(grade2.recentAccuracy).toBeCloseTo(0.8);
    expect(grade2.level).toBe('onTheWay');
    expect(standing.grades.find((grade) => grade.gradeId === 3)!.topicsTotal).toBe(4);
  });

  it('only the latest sessions count, so improvement shows', () => {
    const old = Array.from({ length: 5 }, (_, i) => s('a1', at(2026, 11, 1 + i), 10, 2));
    const fresh = Array.from({ length: 5 }, (_, i) => s('a1', at(2026, 12, 10 + i), 10, 10));
    const { standing } = buildResults([...old, ...fresh], [], resolve, NOW);
    expect(standing.topics[0].recentAnswered).toBe(50);
    expect(standing.topics[0].recentAccuracy).toBe(1);
    expect(standing.topics[0].answered).toBe(100);
    expect(standing.topics[0].level).toBe('strong');
  });

  it('a strong topic left for 30+ days is offered again and not called a strength', () => {
    const { standing } = buildResults([s('a1', at(2026, 10, 1), 10, 10), s('a1', at(2026, 10, 2), 10, 10)], [], resolve, NOW);
    expect(standing.topics[0].stale).toBe(true);
    expect(standing.topics[0].level).toBe('strong');
    expect(standing.strongest).toEqual([]);
    expect(standing.revisit.map((topic) => topic.topicId)).toEqual(['topicA']);
  });

  it('remembers the latest activity of a topic for the practice link', () => {
    const { standing } = buildResults([s('a1', at(2026, 12, 10), 10, 5), s('a2', at(2026, 12, 15), 10, 5)], [], resolve, NOW);
    expect(standing.topics[0].lastGameId).toBe('a2');
    expect(standing.topics[0].sessions).toBe(2);
  });
});

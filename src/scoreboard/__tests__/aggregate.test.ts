import { describe, expect, it } from 'vitest';
import { buildScoreboard, splitDuration, startOfWeek } from '../aggregate';

// Wednesday 2026-12-16 12:00 local. The Israeli week starts on Sunday 2026-12-13.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).toISOString();
const session = (gameId: string, completedAt: string | null, questionsCount: number, correctCount: number) => ({
  gameId,
  completedAt,
  questionsCount,
  correctCount,
});

describe('scoreboard aggregation', () => {
  it('is empty and divides by nothing for no data', () => {
    const board = buildScoreboard([], [], NOW);
    expect(board.accuracy).toBeNull();
    expect(board.sessionsCompleted).toBe(0);
    expect(board.daysThisWeek).toBe(0);
    expect(board.last).toBeNull();
    expect(board.perActivity).toEqual([]);
  });

  it('starts the week on Sunday in local time', () => {
    expect(startOfWeek(NOW)).toEqual(new Date(2026, 11, 13));
    expect(startOfWeek(new Date(2026, 11, 13, 0, 5))).toEqual(new Date(2026, 11, 13));
    expect(startOfWeek(new Date(2026, 11, 19, 23, 59))).toEqual(new Date(2026, 11, 13));
  });

  it('counts only this week, distinct days, per activity accuracy', () => {
    const board = buildScoreboard(
      [
        session('a', at(2026, 12, 12, 23), 10, 10), // Saturday: previous week
        session('a', at(2026, 12, 13), 10, 5),
        session('a', at(2026, 12, 13, 18), 10, 7), // same day
        session('b', at(2026, 12, 15), 20, 20),
        session('c', null, 5, 5), // never completed: ignored
        session('d', at(2026, 12, 14), 0, 0), // nothing answered
      ],
      [],
      NOW,
    );
    expect(board.sessionsCompleted).toBe(5);
    expect(board.exercisesAnswered).toBe(50);
    expect(board.correctAnswers).toBe(42);
    expect(board.accuracy).toBeCloseTo(0.84);
    expect(board.daysThisWeek).toBe(3);
    expect(board.last).toEqual({ gameId: 'b', completedAt: at(2026, 12, 15) });
    const a = board.perActivity.find((entry) => entry.gameId === 'a')!;
    expect(a.sessions).toBe(3);
    expect(a.accuracy).toBeCloseTo(22 / 30);
    expect(board.perActivity.find((entry) => entry.gameId === 'd')!.accuracy).toBeNull();
    expect(board.perActivity[0].gameId).toBe('a');
  });

  it('sums stored durations of timed results, total and this week, ignoring bad values', () => {
    const board = buildScoreboard(
      [],
      [
        { completedAt: at(2026, 12, 10), totalDurationMs: 60_000 },
        { completedAt: at(2026, 12, 14), totalDurationMs: 90_000 },
        { completedAt: at(2026, 12, 15), totalDurationMs: Number.NaN },
        { completedAt: 'garbage', totalDurationMs: 5_000 },
      ],
      NOW,
    );
    expect(board.timedSessions).toBe(3);
    expect(board.timedMsTotal).toBe(150_000);
    expect(board.timedMsThisWeek).toBe(90_000);
    expect(board.daysThisWeek).toBe(2);
  });

  it('splits durations', () => {
    expect(splitDuration(-5)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
    expect(splitDuration(45_000)).toEqual({ hours: 0, minutes: 0, seconds: 45 });
    expect(splitDuration(3_725_000)).toEqual({ hours: 1, minutes: 2, seconds: 5 });
  });
});

import type { GameSession } from '../types/activity';
import type { TrainingSessionResult } from '../types/training';

/**
 * Read-only aggregation behind the primary-band scoreboard ("לוח תוצאות").
 * Pure: takes what the trackers already store and returns plain numbers.
 * See docs/primary-design/scoreboard.md for what each figure means.
 */

export type ScoreSession = Pick<GameSession, 'gameId' | 'completedAt' | 'questionsCount' | 'correctCount'>;
export type ScoreTimedResult = Pick<TrainingSessionResult, 'completedAt' | 'totalDurationMs'>;

export interface ActivityScore {
  gameId: string;
  sessions: number;
  answered: number;
  correct: number;
  /** 0-1, correct / answered; `null` when nothing was answered. */
  accuracy: number | null;
  lastCompletedAt: string;
}

export interface Scoreboard {
  sessionsCompleted: number;
  exercisesAnswered: number;
  correctAnswers: number;
  /** 0-1 overall, `null` when no exercise was answered. */
  accuracy: number | null;
  /** Distinct local calendar days with a completed session in the current (Sunday-start) week. */
  daysThisWeek: number;
  /** Sum of stored durations of timed-challenge sessions only (the only sessions that store time). */
  timedMsTotal: number;
  timedMsThisWeek: number;
  timedSessions: number;
  /** Most recent completed session, or `null`. */
  last: { gameId: string; completedAt: string } | null;
  /** Most practiced first. */
  perActivity: ActivityScore[];
}

/** Local midnight of the Sunday that starts the week containing `now` (Israeli week). */
export function startOfWeek(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
}

function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function parse(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function ratio(correct: number, answered: number): number | null {
  return answered > 0 ? Math.min(1, correct / answered) : null;
}

export function buildScoreboard(sessions: ScoreSession[], timedResults: ScoreTimedResult[], now: Date = new Date()): Scoreboard {
  const weekStart = startOfWeek(now).getTime();
  const weekDays = new Set<string>();
  const byActivity = new Map<string, ActivityScore>();
  let last: Scoreboard['last'] = null;
  let lastTime = -Infinity;
  let sessionsCompleted = 0;
  let exercisesAnswered = 0;
  let correctAnswers = 0;

  for (const session of sessions) {
    const completed = parse(session.completedAt);
    if (!completed) continue;
    const answered = nonNegative(session.questionsCount);
    const correct = Math.min(answered, nonNegative(session.correctCount));
    sessionsCompleted += 1;
    exercisesAnswered += answered;
    correctAnswers += correct;
    if (completed.getTime() >= weekStart) weekDays.add(localDayKey(completed));
    if (completed.getTime() > lastTime) {
      lastTime = completed.getTime();
      last = { gameId: session.gameId, completedAt: session.completedAt! };
    }
    const entry = byActivity.get(session.gameId) ?? {
      gameId: session.gameId,
      sessions: 0,
      answered: 0,
      correct: 0,
      accuracy: null,
      lastCompletedAt: session.completedAt!,
    };
    entry.sessions += 1;
    entry.answered += answered;
    entry.correct += correct;
    if (session.completedAt! > entry.lastCompletedAt) entry.lastCompletedAt = session.completedAt!;
    byActivity.set(session.gameId, entry);
  }

  let timedMsTotal = 0;
  let timedMsThisWeek = 0;
  let timedSessions = 0;
  for (const result of timedResults) {
    const completed = parse(result.completedAt);
    if (!completed) continue;
    const ms = nonNegative(result.totalDurationMs);
    timedSessions += 1;
    timedMsTotal += ms;
    if (completed.getTime() >= weekStart) {
      timedMsThisWeek += ms;
      weekDays.add(localDayKey(completed));
    }
  }

  const perActivity = [...byActivity.values()]
    .map((entry) => ({ ...entry, accuracy: ratio(entry.correct, entry.answered) }))
    .sort((a, b) => b.answered - a.answered || b.lastCompletedAt.localeCompare(a.lastCompletedAt));

  return {
    sessionsCompleted,
    exercisesAnswered,
    correctAnswers,
    accuracy: ratio(correctAnswers, exercisesAnswered),
    daysThisWeek: weekDays.size,
    timedMsTotal,
    timedMsThisWeek,
    timedSessions,
    last,
    perActivity,
  };
}

/** Whole hours and minutes for display; sub-minute time reports `{0, 0}` with `seconds`. */
export function splitDuration(ms: number): { hours: number; minutes: number; seconds: number } {
  const totalSeconds = Math.floor(nonNegative(ms) / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60, seconds: totalSeconds % 60 };
}

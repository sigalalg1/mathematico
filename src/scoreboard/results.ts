import { ratio, startOfWeek, type ScoreSession, type ScoreTimedResult } from './aggregate';

/**
 * Pure aggregation behind the primary-band results page ("ההתקדמות שלי"): effort (days, streak, time) and
 * knowledge standing (per grade and topic). Reads only what the trackers already store: the activity log
 * (`gameId`, `completedAt`, `questionsCount`, `correctCount`) and timed-challenge results. Definitions and
 * thresholds live in docs/primary-design/results-page.md and are exported here so tests and UI share them.
 */

/** Level thresholds and sample rules (see the doc). */
export const RESULTS_RULES = {
  /** Most recent sessions of a topic that the level looks at. */
  recentSessions: 5,
  /** A level needs at least this many sessions... */
  minSessions: 2,
  /** ...and at least this many answered exercises in them. */
  minAnswered: 10,
  /** Accuracy at or above this is "strong". */
  strongAt: 0.85,
  /** Accuracy at or above this (and below strongAt) is "on the way". */
  onTheWayAt: 0.6,
  /** A topic not practiced for this many days is suggested again, whatever its level. */
  staleDays: 30,
  maxStrongest: 3,
  maxRevisit: 3,
} as const;

export type Level = 'notEnough' | 'learning' | 'onTheWay' | 'strong';

/** Maps a stored activity (game) id to its grade and topic; `undefined` for an id that is no longer known. */
export type ActivityResolver = (gameId: string) => { gradeId: number; topicId: string } | undefined;

export interface WeekDay {
  /** 0 = Sunday ... 6 = Saturday. */
  weekday: number;
  /** Local `YYYY-MM-DD`. */
  dateKey: string;
  practiced: boolean;
  sessions: number;
  isToday: boolean;
  isFuture: boolean;
}

export type HighlightKind = 'streak' | 'manyDays' | 'someDays' | 'oneDay' | 'none';

export interface Effort {
  sessions: number;
  exercises: number;
  daysThisWeek: number;
  sessionsThisWeek: number;
  exercisesThisWeek: number;
  /** Consecutive practice days ending today, or ending yesterday when today has no practice yet. */
  streak: number;
  week: WeekDay[];
  highlight: { kind: HighlightKind; days: number; streak: number; exercises: number };
  /** Time exists only for timed challenges; `timedSessions` is how many produced it. */
  timedMsTotal: number;
  timedMsThisWeek: number;
  timedSessions: number;
}

export interface TopicStanding {
  topicId: string;
  gradeId: number;
  level: Level;
  /** Sessions with answers, all time. */
  sessions: number;
  answered: number;
  correct: number;
  /** The sample the level was computed from: the latest sessions (see `recentSessions`). */
  recentSessions: number;
  recentAnswered: number;
  /** 0-1 over the recent sample; `null` when there is no answered exercise. */
  recentAccuracy: number | null;
  lastCompletedAt: string;
  /** The activity most recently practiced in this topic: where "practice" leads. */
  lastGameId: string;
  /** Not practiced for `staleDays` or more. */
  stale: boolean;
}

export interface GradeStanding {
  gradeId: number;
  level: Level;
  /** Topics of the grade with at least one stored session. */
  topicsPracticed: number;
  /** Topics that have enough data for a level. */
  topicsWithLevel: number;
  /** Playable topics of the grade (when the caller gave the catalog size), else `null`. */
  topicsTotal: number | null;
  recentAnswered: number;
  recentAccuracy: number | null;
  /** Practiced topics, highest answered first. */
  topics: TopicStanding[];
}

export interface Standing {
  grades: GradeStanding[];
  topics: TopicStanding[];
  strongest: TopicStanding[];
  revisit: TopicStanding[];
  /** Sessions whose activity id does not map to a topic (not in any level). */
  unmappedSessions: number;
}

export interface Results {
  effort: Effort;
  standing: Standing;
}

const DAY_MS = 86_400_000;
/** Sessions stamped later than now by more than this are treated as bad clock data and ignored. */
const FUTURE_TOLERANCE_MS = 5 * 60_000;

function dateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function count(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Drops records with an unreadable date or a date in the future; the same filter is used for every figure. */
export function validPast<T extends { completedAt: string | null }>(items: T[], now: Date): T[] {
  return items.filter((item) => {
    const date = parse(item.completedAt);
    return date !== null && date.getTime() <= now.getTime() + FUTURE_TOLERANCE_MS;
  });
}

/** The level of a sample: needs `minSessions` and `minAnswered`; thresholds on accuracy. */
export function levelOf(sessions: number, answered: number, accuracy: number | null): Level {
  if (accuracy === null || sessions < RESULTS_RULES.minSessions || answered < RESULTS_RULES.minAnswered) return 'notEnough';
  if (accuracy >= RESULTS_RULES.strongAt) return 'strong';
  if (accuracy >= RESULTS_RULES.onTheWayAt) return 'onTheWay';
  return 'learning';
}

function buildEffort(sessions: ScoreSession[], timed: ScoreTimedResult[], now: Date): Effort {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = dateKey(today);
  const weekStart = startOfWeek(now);
  const perDay = new Map<string, number>();
  let exercises = 0;
  let sessionsThisWeek = 0;
  let exercisesThisWeek = 0;
  const weekStartMs = weekStart.getTime();

  for (const session of sessions) {
    const completed = parse(session.completedAt)!;
    const answered = count(session.questionsCount);
    exercises += answered;
    const key = dateKey(completed);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
    if (completed.getTime() >= weekStartMs) {
      sessionsThisWeek += 1;
      exercisesThisWeek += answered;
    }
  }

  let timedMsTotal = 0;
  let timedMsThisWeek = 0;
  for (const result of timed) {
    const completed = parse(result.completedAt)!;
    const ms = Number.isFinite(result.totalDurationMs) && result.totalDurationMs > 0 ? result.totalDurationMs : 0;
    timedMsTotal += ms;
    if (completed.getTime() >= weekStartMs) timedMsThisWeek += ms;
    // A timed round is practice even if its activity-log row is missing.
    const key = dateKey(completed);
    if (!perDay.has(key)) perDay.set(key, 0);
  }

  const week: WeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
    const key = dateKey(day);
    week.push({
      weekday: i,
      dateKey: key,
      practiced: perDay.has(key),
      sessions: perDay.get(key) ?? 0,
      isToday: key === todayKey,
      isFuture: day.getTime() > today.getTime(),
    });
  }
  const daysThisWeek = week.filter((day) => day.practiced).length;

  // Streak: walk back from today (or yesterday, when today is still empty).
  let streak = 0;
  let cursor = new Date(today);
  if (!perDay.has(dateKey(cursor))) cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  while (perDay.has(dateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }

  const kind: HighlightKind =
    streak >= 3 ? 'streak' : daysThisWeek >= 4 ? 'manyDays' : daysThisWeek >= 2 ? 'someDays' : daysThisWeek === 1 ? 'oneDay' : 'none';

  return {
    sessions: sessions.length,
    exercises,
    daysThisWeek,
    sessionsThisWeek,
    exercisesThisWeek,
    streak,
    week,
    highlight: { kind, days: daysThisWeek, streak, exercises: exercisesThisWeek },
    timedMsTotal,
    timedMsThisWeek,
    timedSessions: timed.length,
  };
}

interface Entry {
  gameId: string;
  completedAt: string;
  time: number;
  answered: number;
  correct: number;
}

function buildStanding(
  sessions: ScoreSession[],
  resolve: ActivityResolver,
  gradeTopicCounts: Record<number, number> | undefined,
  now: Date,
): Standing {
  const byTopic = new Map<string, { gradeId: number; topicId: string; entries: Entry[] }>();
  let unmappedSessions = 0;
  for (const session of sessions) {
    const found = resolve(session.gameId);
    if (!found) {
      unmappedSessions += 1;
      continue;
    }
    const answered = count(session.questionsCount);
    const completed = parse(session.completedAt)!;
    const key = `${found.gradeId}/${found.topicId}`;
    const bucket = byTopic.get(key) ?? { gradeId: found.gradeId, topicId: found.topicId, entries: [] };
    bucket.entries.push({
      gameId: session.gameId,
      completedAt: session.completedAt!,
      time: completed.getTime(),
      answered,
      correct: Math.min(answered, count(session.correctCount)),
    });
    byTopic.set(key, bucket);
  }

  const topics: TopicStanding[] = [];
  for (const { gradeId, topicId, entries } of byTopic.values()) {
    entries.sort((a, b) => b.time - a.time);
    const withAnswers = entries.filter((entry) => entry.answered > 0);
    const recent = withAnswers.slice(0, RESULTS_RULES.recentSessions);
    const recentAnswered = recent.reduce((sum, entry) => sum + entry.answered, 0);
    const recentCorrect = recent.reduce((sum, entry) => sum + entry.correct, 0);
    const recentAccuracy = ratio(recentCorrect, recentAnswered);
    const lastTime = entries[0].time;
    topics.push({
      topicId,
      gradeId,
      level: levelOf(recent.length, recentAnswered, recentAccuracy),
      sessions: withAnswers.length,
      answered: withAnswers.reduce((sum, entry) => sum + entry.answered, 0),
      correct: withAnswers.reduce((sum, entry) => sum + entry.correct, 0),
      recentSessions: recent.length,
      recentAnswered,
      recentAccuracy,
      lastCompletedAt: entries[0].completedAt,
      lastGameId: entries[0].gameId,
      stale: now.getTime() - lastTime >= RESULTS_RULES.staleDays * DAY_MS,
    });
  }
  topics.sort((a, b) => b.answered - a.answered || a.topicId.localeCompare(b.topicId));

  const grades: GradeStanding[] = [];
  const gradeIds = [...new Set(topics.map((topic) => topic.gradeId))].sort((a, b) => a - b);
  for (const gradeId of gradeIds) {
    const mine = topics.filter((topic) => topic.gradeId === gradeId);
    const leveled = mine.filter((topic) => topic.level !== 'notEnough');
    const recentAnswered = leveled.reduce((sum, topic) => sum + topic.recentAnswered, 0);
    const recentCorrect = leveled.reduce((sum, topic) => sum + Math.round((topic.recentAccuracy ?? 0) * topic.recentAnswered), 0);
    const accuracy = ratio(recentCorrect, recentAnswered);
    grades.push({
      gradeId,
      level: leveled.length === 0 ? 'notEnough' : levelOf(RESULTS_RULES.minSessions, recentAnswered, accuracy),
      topicsPracticed: mine.length,
      topicsWithLevel: leveled.length,
      topicsTotal: gradeTopicCounts?.[gradeId] ?? null,
      recentAnswered,
      recentAccuracy: leveled.length === 0 ? null : accuracy,
      topics: mine,
    });
  }

  const strongest = topics
    .filter((topic) => topic.level === 'strong' && !topic.stale)
    .sort((a, b) => (b.recentAccuracy ?? 0) - (a.recentAccuracy ?? 0) || b.recentAnswered - a.recentAnswered)
    .slice(0, RESULTS_RULES.maxStrongest);
  const revisit = topics
    .filter((topic) => topic.level === 'learning' || (topic.stale && topic.level !== 'notEnough'))
    .sort((a, b) => Number(b.level === 'learning') - Number(a.level === 'learning') || (a.recentAccuracy ?? 0) - (b.recentAccuracy ?? 0))
    .slice(0, RESULTS_RULES.maxRevisit);

  return { grades, topics, strongest, revisit, unmappedSessions };
}

/**
 * Builds the whole results page model. `now` is injected for tests. Records with an unreadable or future
 * `completedAt` are ignored everywhere.
 */
export function buildResults(
  sessions: ScoreSession[],
  timedResults: ScoreTimedResult[],
  resolve: ActivityResolver,
  now: Date = new Date(),
  gradeTopicCounts?: Record<number, number>,
): Results {
  const good = validPast(Array.isArray(sessions) ? sessions : [], now);
  const goodTimed = validPast(Array.isArray(timedResults) ? timedResults : [], now);
  return {
    effort: buildEffort(good, goodTimed, now),
    standing: buildStanding(good, resolve, gradeTopicCounts, now),
  };
}

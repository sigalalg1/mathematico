import type { TrainingCapabilities } from '../types/training';

/**
 * The level of "האימון שלי" (my practice): easy / medium / hard, mapped onto each activity's own difficulty list.
 *
 * Activities declare their difficulties themselves (3 for most, 5 for one, 0 for some), so a level is a
 * position, not an id: easy is the first declared difficulty, hard the last, medium the middle one (declared
 * order is easiest to hardest everywhere). With fewer levels the nearest one is used. See
 * docs/primary-design/personal-practice-level.md.
 */

export const PRACTICE_LEVELS = ['easy', 'medium', 'hard'] as const;
export type PracticeLevel = (typeof PRACTICE_LEVELS)[number];

export function isPracticeLevel(value: unknown): value is PracticeLevel {
  return typeof value === 'string' && (PRACTICE_LEVELS as readonly string[]).includes(value);
}

export interface LevelDifficulty {
  /** The difficulty to generate at; null when the activity declares none (a single pool). */
  difficultyId: string | null;
  /** True when the level asked for was locked on the plan and a lower, free one was served instead. */
  fellBack: boolean;
}

/** The index of the wanted level among `count` declared difficulties (0 = easiest). */
export function levelIndex(level: PracticeLevel, count: number): number {
  if (count <= 1) return 0;
  const position = PRACTICE_LEVELS.indexOf(level); // 0, 1, 2
  return Math.round((position * (count - 1)) / (PRACTICE_LEVELS.length - 1));
}

/**
 * The difficulty an activity serves for a level. Never a locked one: when the wanted difficulty is locked the
 * nearest easier unlocked one is used (then the nearest harder one), and `fellBack` says so.
 */
export function resolveLevelDifficulty(
  capabilities: Pick<TrainingCapabilities, 'difficulties' | 'defaultDifficultyId'>,
  level: PracticeLevel,
  isDifficultyLocked: (difficultyId: string) => boolean,
): LevelDifficulty {
  const { difficulties, defaultDifficultyId } = capabilities;
  if (difficulties.length === 0) return { difficultyId: defaultDifficultyId, fellBack: false };
  const wanted = levelIndex(level, difficulties.length);
  if (!isDifficultyLocked(difficulties[wanted].id)) return { difficultyId: difficulties[wanted].id, fellBack: false };
  for (let distance = 1; distance < difficulties.length; distance += 1) {
    for (const index of [wanted - distance, wanted + distance]) {
      const option = difficulties[index];
      if (option && !isDifficultyLocked(option.id)) return { difficultyId: option.id, fellBack: true };
    }
  }
  // Everything locked (not expected: the first level is free): keep the activity's default, as before.
  return { difficultyId: defaultDifficultyId, fellBack: true };
}

/** What the learner picked for "my practice". `level` null = nothing picked: each activity's default level. */
export interface PersonalChoice {
  gradeId: number;
  level: PracticeLevel | null;
}

const KEY_PREFIX = 'mathematico-personal-practice';

export function personalChoiceKey(userId: string | null | undefined): string {
  return `${KEY_PREFIX}:${userId ?? 'guest'}`;
}

export function readPersonalChoice(userId: string | null | undefined): PersonalChoice | null {
  try {
    const raw = localStorage.getItem(personalChoiceKey(userId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value === null || typeof value !== 'object') return null;
    const record = value as Record<string, unknown>;
    if (typeof record.gradeId !== 'number' || !Number.isInteger(record.gradeId)) return null;
    return { gradeId: record.gradeId, level: isPracticeLevel(record.level) ? record.level : null };
  } catch {
    return null;
  }
}

export function writePersonalChoice(userId: string | null | undefined, choice: PersonalChoice): void {
  try {
    localStorage.setItem(personalChoiceKey(userId), JSON.stringify(choice));
  } catch {
    // Remembering is a convenience; a full or blocked store must never break the screen.
  }
}

/** The path that starts my practice for a choice (the level is left out when none was picked). */
export function personalStartPath(choice: PersonalChoice): string {
  const level = choice.level ? `&level=${choice.level}` : '';
  return `/exam?start=personal&grade=${choice.gradeId}${level}`;
}

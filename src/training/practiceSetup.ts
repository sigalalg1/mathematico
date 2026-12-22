import type { TrainingCapabilities } from '../types/training';

/**
 * The last practice setup a child chose on the setup screen (primary band): the question count, and the difficulty per
 * activity. Stored per local profile (a child of a signed-in parent, or this device's guest), like the topic picker's
 * last choices. Everything is validated against the activity before it is used.
 */
export interface PracticeSetup {
  count: number | null;
  difficulties: Record<string, string>;
}

/** The owner's default: 10 questions, on the easiest level. */
export const PREFERRED_SETUP_COUNT = 10;

const KEY_PREFIX = 'mathematico-practice-setup';

export function practiceSetupKey(localId: string | null | undefined): string {
  return `${KEY_PREFIX}:${localId ?? 'guest'}`;
}

export function readPracticeSetup(localId: string | null | undefined): PracticeSetup {
  const empty: PracticeSetup = { count: null, difficulties: {} };
  try {
    const raw = localStorage.getItem(practiceSetupKey(localId));
    if (!raw) return empty;
    const value: unknown = JSON.parse(raw);
    if (value === null || typeof value !== 'object') return empty;
    const record = value as Record<string, unknown>;
    const difficulties: Record<string, string> = {};
    if (record.difficulties !== null && typeof record.difficulties === 'object') {
      for (const [key, val] of Object.entries(record.difficulties as Record<string, unknown>)) if (typeof val === 'string') difficulties[key] = val;
    }
    const count = typeof record.count === 'number' && Number.isInteger(record.count) ? record.count : null;
    return { count, difficulties };
  } catch {
    return empty;
  }
}

export function rememberPracticeSetup(localId: string | null | undefined, activityId: string, count: number, difficultyId: string | null): void {
  const current = readPracticeSetup(localId);
  const difficulties = { ...current.difficulties };
  if (difficultyId) difficulties[activityId] = difficultyId;
  try {
    localStorage.setItem(practiceSetupKey(localId), JSON.stringify({ count, difficulties }));
  } catch {
    /* remembering is a convenience */
  }
}

/** The setup to preselect: the remembered one when the activity offers it, else 10 questions (when offered) on the easiest level. */
export function initialPracticeSetup(
  activityId: string,
  capabilities: Pick<TrainingCapabilities, 'questionCounts' | 'defaultQuestionCount' | 'difficulties'>,
  remembered: PracticeSetup,
): { count: number; difficultyId: string | null } {
  const { questionCounts, defaultQuestionCount, difficulties } = capabilities;
  const count =
    remembered.count !== null && questionCounts.includes(remembered.count)
      ? remembered.count
      : questionCounts.includes(PREFERRED_SETUP_COUNT)
        ? PREFERRED_SETUP_COUNT
        : defaultQuestionCount;
  const wanted = remembered.difficulties[activityId];
  const difficultyId = wanted && difficulties.some((option) => option.id === wanted) ? wanted : (difficulties[0]?.id ?? null);
  return { count, difficultyId };
}

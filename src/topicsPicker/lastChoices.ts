/**
 * "Last choices" of the practice-by-topic picker: grade, topic, activity and question count. Stored in
 * localStorage per signed-in user (or per device for a guest), like the other small client-side stores. Nothing
 * here is trusted: every field is validated against the real catalog before it is used.
 */
export interface LastChoices {
  gradeId: number;
  topicId: string | null;
  activityId: string | null;
  count: number | null;
  /** Last explicitly chosen difficulty per activity id. */
  difficulties?: Record<string, string>;
}

const KEY_PREFIX = 'mathematico-topic-picker';

export function lastChoicesKey(userId: string | null | undefined): string {
  return `${KEY_PREFIX}:${userId ?? 'guest'}`;
}

export function readLastChoices(userId: string | null | undefined): LastChoices | null {
  try {
    const raw = localStorage.getItem(lastChoicesKey(userId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value === null || typeof value !== 'object') return null;
    const record = value as Record<string, unknown>;
    if (typeof record.gradeId !== 'number' || !Number.isInteger(record.gradeId)) return null;
    const difficulties: Record<string, string> = {};
    if (record.difficulties !== null && typeof record.difficulties === 'object') {
      for (const [key, val] of Object.entries(record.difficulties as Record<string, unknown>)) {
        if (typeof val === 'string') difficulties[key] = val;
      }
    }
    return {
      difficulties,
      gradeId: record.gradeId,
      topicId: typeof record.topicId === 'string' ? record.topicId : null,
      activityId: typeof record.activityId === 'string' ? record.activityId : null,
      count: typeof record.count === 'number' && Number.isFinite(record.count) ? record.count : null,
    };
  } catch {
    return null;
  }
}

export function writeLastChoices(userId: string | null | undefined, choices: LastChoices): void {
  try {
    localStorage.setItem(lastChoicesKey(userId), JSON.stringify(choices));
  } catch {
    // Remembering is a convenience; a full or blocked store must never break the screen.
  }
}

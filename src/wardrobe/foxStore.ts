import {
  LOOK_SLOTS,
  RANDOM_DANCE,
  danceItems,
  findItem,
  itemIdsUnlockedBy,
  nextUnlockTarget,
} from './manifest';

/*
 * Per-profile state of "השועל שלי": qualifying practice count, unlocked items, "new" (not yet viewed) items, the saved
 * look and the chosen celebration dance. Kept in localStorage under a key that includes the profile scope (the signed-in
 * user's id, or "guest" on this device), so a future profile switch can never leak one child's rewards to another.
 * Signed in, the same object is also mirrored (best effort, no table, no migration) into the auth user's metadata
 * under `fox_state`, following src/profile/profileSettings.ts; local storage stays the source the screens read.
 */

/** A practice qualifies when at least this many questions were answered (a wrong answer counts, a skip does not). */
export const QUALIFYING_ANSWERS = 5;
/** How many counted session ids are remembered (enough to make re-renders and reloads idempotent). */
export const COUNTED_SESSIONS_MAX = 100;

export interface FoxState {
  v: 1;
  /** Qualifying practices so far. */
  count: number;
  /** Items opened by practices (items open from the start are implied by the manifest and not listed). */
  unlocked: string[];
  /** Unlocked items the child has not looked at yet ("חדש"). */
  fresh: string[];
  /** The saved look: slot -> item id (a missing slot means "none"). */
  look: Record<string, string>;
  /** Celebration dance: a dance item id, or 'random' (today's behaviour). */
  dance: string;
  /** Session ids already counted, newest last, bounded. */
  counted: string[];
}

export const FOX_CHANGED_EVENT = 'mathematico-fox-changed';
export const FOX_METADATA_KEY = 'fox_state';

export function foxStorageKey(scope: string): string {
  return `mathematico-fox:v1:${scope}`;
}

export function emptyFoxState(): FoxState {
  return { v: 1, count: 0, unlocked: [], fresh: [], look: {}, dance: RANDOM_DANCE, counted: [] };
}

function strings(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) if (typeof v === 'string' && v.length > 0 && v.length <= 80 && !out.includes(v)) out.push(v);
  return out.slice(-max);
}

/** Makes whatever was stored safe: unknown items, locked looks and a bad dance are dropped. */
export function normalizeFoxState(raw: unknown): FoxState {
  const src = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const count = typeof src.count === 'number' && Number.isFinite(src.count) ? Math.max(0, Math.min(100000, Math.floor(src.count))) : 0;
  const unlocked = strings(src.unlocked, 200).filter((id) => findItem(id));
  const open = new Set([...unlocked, ...itemIdsUnlockedBy(count)]);
  const fresh = strings(src.fresh, 200).filter((id) => findItem(id) && open.has(id));
  const look: Record<string, string> = {};
  const rawLook = src.look !== null && typeof src.look === 'object' ? (src.look as Record<string, unknown>) : {};
  for (const slot of LOOK_SLOTS) {
    const id = rawLook[slot];
    const item = typeof id === 'string' ? findItem(id) : undefined;
    if (item && item.slot === slot && open.has(item.id)) look[slot] = item.id;
  }
  const danceId = typeof src.dance === 'string' ? src.dance : RANDOM_DANCE;
  const dance = danceId === RANDOM_DANCE || danceItems().some((d) => d.id === danceId) ? danceId : RANDOM_DANCE;
  return { v: 1, count, unlocked, fresh, look, dance, counted: strings(src.counted, COUNTED_SESSIONS_MAX) };
}

/** Everything open for this state: opened by practices plus everything whose target the count has reached. */
export function openItemIds(state: FoxState): Set<string> {
  return new Set([...state.unlocked, ...itemIdsUnlockedBy(state.count)]);
}

export function isItemOpen(state: FoxState, id: string): boolean {
  return openItemIds(state).has(id);
}

export interface PracticeOutcome {
  state: FoxState;
  /** True when this call counted a new qualifying practice. */
  counted: boolean;
  /** Ids opened by exactly this practice. */
  newlyUnlocked: string[];
}

/** Pure: counts one practice (once per session id, only with enough answers). Never touches the look or the dance. */
export function applyPractice(state: FoxState, sessionId: string, answered: number): PracticeOutcome {
  if (!sessionId || !(answered >= QUALIFYING_ANSWERS) || state.counted.includes(sessionId)) {
    return { state, counted: false, newlyUnlocked: [] };
  }
  const before = openItemIds(state);
  const count = state.count + 1;
  const after = itemIdsUnlockedBy(count).filter((id) => !before.has(id));
  const next: FoxState = {
    ...state,
    count,
    unlocked: [...state.unlocked, ...after],
    fresh: [...state.fresh, ...after.filter((id) => !state.fresh.includes(id))],
    counted: [...state.counted, sessionId].slice(-COUNTED_SESSIONS_MAX),
  };
  return { state: next, counted: true, newlyUnlocked: after };
}

/** How many more qualifying practices until the next item opens, or null when everything is open. */
export function practicesToNext(state: FoxState): number | null {
  const target = nextUnlockTarget(state.count, openItemIds(state));
  return target === null ? null : Math.max(1, target - state.count);
}

/** Merge a remote copy (signed-in metadata) with the local one: never loses practices, rewards or the latest choices. */
export function mergeFoxStates(local: FoxState, remote: FoxState): FoxState {
  const newer = remote.count > local.count ? remote : local;
  const union = (a: string[], b: string[], max: number) => [...new Set([...a, ...b])].slice(-max);
  const merged = normalizeFoxState({
    count: Math.max(local.count, remote.count),
    unlocked: union(local.unlocked, remote.unlocked, 200),
    fresh: union(local.fresh, remote.fresh, 200),
    look: newer.look,
    dance: newer.dance,
    counted: union(remote.counted, local.counted, COUNTED_SESSIONS_MAX),
  });
  return merged;
}

export function foxStatesEqual(a: FoxState, b: FoxState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ----------------------------------------------------------------- storage

export function readFox(scope: string, storage: Pick<Storage, 'getItem'> = localStorage): FoxState {
  try {
    const raw = storage.getItem(foxStorageKey(scope));
    return raw ? normalizeFoxState(JSON.parse(raw)) : emptyFoxState();
  } catch {
    return emptyFoxState();
  }
}

/** Returns false when the device refused the write. */
export function writeFox(scope: string, state: FoxState, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(foxStorageKey(scope), JSON.stringify(normalizeFoxState(state)));
  } catch {
    return false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(FOX_CHANGED_EVENT));
  return true;
}

/** Read-modify-write on this device (synchronous, so two quick calls cannot interleave). */
export function updateFox(scope: string, change: (state: FoxState) => FoxState): FoxState {
  const next = normalizeFoxState(change(readFox(scope)));
  writeFox(scope, next);
  return next;
}

/** Counts a practice for this profile, once per session id. */
export function recordPractice(scope: string, sessionId: string, answered: number): PracticeOutcome {
  const current = readFox(scope);
  const outcome = applyPractice(current, sessionId, answered);
  if (outcome.counted) writeFox(scope, outcome.state);
  return outcome;
}

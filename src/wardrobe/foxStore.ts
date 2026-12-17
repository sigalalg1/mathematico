import {
  LOOK_SLOTS,
  RANDOM_DANCE,
  danceItems,
  findItem,
  itemIdsUnlockedBy,
  startingItemIds,
} from './manifest';
import { QUALIFYING_ANSWERS, TOKENS_CONFIG, practiceReward, priceOf } from './tokensConfig';

export { QUALIFYING_ANSWERS };

/*
 * Per-profile state of "השועל שלי": qualifying practice count, the token ledger, the items bought (owned), the saved look and
 * the chosen celebration dance. Kept in localStorage under a key that includes the profile scope (the signed-in user's id,
 * or "guest" on this device), so a future profile switch can never leak one child's rewards to another.
 * Signed in, the same object is also mirrored (best effort, no table, no migration) into the auth user's metadata
 * under `fox_state`, following src/profile/profileSettings.ts; local storage stays the source the screens read.
 *
 * Versions: v1 (practice-count unlocks: `unlocked`, `fresh`) is migrated on read to v2 (tokens): everything a profile already
 * had open (stored unlocks, the items its count had reached, the items that were open from the start) becomes owned, the
 * look/dance/count/counted ids are kept, and the starting balance is granted once. Nothing is ever lost by the migration.
 * The balance is `earned - spent` (never negative); both only grow, which makes merging two devices safe.
 */

/** How many counted session ids are remembered (enough to make re-renders and reloads idempotent). */
export const COUNTED_SESSIONS_MAX = 100;

export interface FoxState {
  v: 2;
  /** Qualifying practices so far. */
  count: number;
  /** Tokens ever received (the starting balance included). */
  earned: number;
  /** Tokens ever spent. */
  spent: number;
  /** True once the starting balance was granted to this profile (so it is never granted twice). */
  granted: boolean;
  /** Profile-local calendar day (YYYY-MM-DD) that `dayEarned` belongs to. */
  day: string;
  /** Tokens paid from practices on `day` (for the daily cap). */
  dayEarned: number;
  /** Items bought (or kept from the old unlocks). */
  owned: string[];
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

/** The profile-local calendar day as YYYY-MM-DD. */
export function localDay(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function emptyFoxState(): FoxState {
  return {
    v: 2,
    count: 0,
    earned: TOKENS_CONFIG.startingBalance,
    spent: 0,
    granted: true,
    day: '',
    dayEarned: 0,
    owned: [],
    look: {},
    dance: RANDOM_DANCE,
    counted: [],
  };
}

function strings(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) if (typeof v === 'string' && v.length > 0 && v.length <= 80 && !out.includes(v)) out.push(v);
  return out.slice(-max);
}

function nonNegative(raw: unknown, max = 100000000): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(max, Math.floor(raw))) : 0;
}

/** Makes whatever was stored safe (and migrates v1): unknown items, unowned looks and a bad dance are dropped. */
export function normalizeFoxState(raw: unknown): FoxState {
  if (raw === null || typeof raw !== 'object') return emptyFoxState();
  const src = raw as Record<string, unknown>;
  const count = nonNegative(src.count, 100000);
  const isV2 = src.v === 2;
  let owned: string[];
  let earned: number;
  let granted: boolean;
  if (isV2) {
    owned = strings(src.owned, 200).filter((id) => findItem(id));
    earned = nonNegative(src.earned);
    granted = src.granted !== false;
  } else {
    // v1 -> v2: keep everything the child had open under the old rules, and grant the starting balance once.
    owned = [...new Set([...strings(src.unlocked, 200), ...itemIdsUnlockedBy(count), ...startingItemIds()])].filter((id) => findItem(id));
    earned = TOKENS_CONFIG.startingBalance;
    granted = true;
  }
  const open = new Set(owned);
  const look: Record<string, string> = {};
  const rawLook = src.look !== null && typeof src.look === 'object' ? (src.look as Record<string, unknown>) : {};
  for (const slot of LOOK_SLOTS) {
    const id = rawLook[slot];
    const item = typeof id === 'string' ? findItem(id) : undefined;
    if (item && item.slot === slot && open.has(item.id)) look[slot] = item.id;
  }
  const danceId = typeof src.dance === 'string' ? src.dance : RANDOM_DANCE;
  const dance = danceId === RANDOM_DANCE || (danceItems().some((d) => d.id === danceId) && open.has(danceId)) ? danceId : RANDOM_DANCE;
  const day = isV2 && typeof src.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.day) ? src.day : '';
  return {
    v: 2,
    count,
    earned,
    spent: isV2 ? nonNegative(src.spent) : 0,
    granted,
    day,
    dayEarned: day ? nonNegative(src.dayEarned) : 0,
    owned,
    look,
    dance,
    counted: strings(src.counted, COUNTED_SESSIONS_MAX),
  };
}

export function ownedIds(state: FoxState): Set<string> {
  return new Set(state.owned);
}

export function isOwned(state: FoxState, id: string): boolean {
  return state.owned.includes(id);
}

/** Tokens the profile can spend now (never negative). */
export function balanceOf(state: FoxState): number {
  return Math.max(0, state.earned - state.spent);
}

/** Tokens already paid for practices on `today`. */
export function earnedToday(state: FoxState, today: string): number {
  return state.day === today ? state.dayEarned : 0;
}

export interface PracticeOutcome {
  state: FoxState;
  /** True when this call counted a new qualifying practice. */
  counted: boolean;
  /** Tokens paid by exactly this practice (0 when it was not counted or the daily cap was already reached). */
  earned: number;
  /** What the practice would have paid without the daily cap. */
  requested: number;
  /** True when the daily cap cut (or removed) the payment. */
  capped: boolean;
}

/**
 * Pure: counts one practice (once per session id, only with enough answered questions) and pays its tokens within the daily
 * cap. Never touches the look, the dance or the owned items.
 */
export function applyPractice(state: FoxState, sessionId: string, answered: number, correct = 0, today: string = localDay()): PracticeOutcome {
  if (!sessionId || !(answered >= QUALIFYING_ANSWERS) || state.counted.includes(sessionId)) {
    return { state, counted: false, earned: 0, requested: 0, capped: false };
  }
  const requested = practiceReward(answered, correct);
  const paidToday = earnedToday(state, today);
  const earned = Math.max(0, Math.min(requested, TOKENS_CONFIG.dailyCap - paidToday));
  const next: FoxState = {
    ...state,
    count: state.count + 1,
    earned: state.earned + earned,
    day: today,
    dayEarned: paidToday + earned,
    counted: [...state.counted, sessionId].slice(-COUNTED_SESSIONS_MAX),
  };
  return { state: next, counted: true, earned, requested, capped: earned < requested };
}

export type PurchaseStatus = 'bought' | 'owned' | 'poor' | 'unknown';

export interface PurchaseOutcome {
  state: FoxState;
  status: PurchaseStatus;
  price: number;
  /** Tokens still missing when the status is 'poor'. */
  missing: number;
}

/** Pure: buys one item. No refunds, no repurchase, never a negative balance. */
export function applyPurchase(state: FoxState, id: string): PurchaseOutcome {
  const item = findItem(id);
  const price = priceOf(id);
  if (!item) return { state, status: 'unknown', price, missing: 0 };
  if (isOwned(state, id)) return { state, status: 'owned', price, missing: 0 };
  const balance = balanceOf(state);
  if (balance < price) return { state, status: 'poor', price, missing: price - balance };
  return { state: { ...state, spent: state.spent + price, owned: [...state.owned, id] }, status: 'bought', price, missing: 0 };
}

/** Merge a remote copy (signed-in metadata) with the local one: never loses tokens, items, practices or the latest choices. */
export function mergeFoxStates(local: FoxState, remote: FoxState): FoxState {
  const newer = remote.count > local.count ? remote : local;
  const union = (a: string[], b: string[], max: number) => [...new Set([...a, ...b])].slice(-max);
  const sameDay = local.day === remote.day;
  const dayWinner = local.day >= remote.day ? local : remote;
  return normalizeFoxState({
    v: 2,
    count: Math.max(local.count, remote.count),
    earned: Math.max(local.earned, remote.earned),
    spent: Math.max(local.spent, remote.spent),
    granted: local.granted || remote.granted,
    day: dayWinner.day,
    dayEarned: sameDay ? Math.max(local.dayEarned, remote.dayEarned) : dayWinner.dayEarned,
    owned: union(local.owned, remote.owned, 200),
    look: newer.look,
    dance: newer.dance,
    counted: union(remote.counted, local.counted, COUNTED_SESSIONS_MAX),
  });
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

/** Counts a practice for this profile, once per session id, and pays its tokens within the daily cap. */
export function recordPractice(scope: string, sessionId: string, answered: number, correct = 0, today: string = localDay()): PracticeOutcome {
  const current = readFox(scope);
  const outcome = applyPractice(current, sessionId, answered, correct, today);
  if (outcome.counted) writeFox(scope, outcome.state);
  return outcome;
}

/** Buys an item for this profile. Reads the stored state at the moment of the call, so a double click cannot pay twice. */
export function purchaseItem(scope: string, id: string): PurchaseOutcome {
  const outcome = applyPurchase(readFox(scope), id);
  if (outcome.status === 'bought') writeFox(scope, outcome.state);
  return outcome;
}

import type { SupabaseClient, User } from '@supabase/supabase-js';
import { USER_METADATA_KEY, readUserProfile, sanitizeNickname } from './profileSettings';

/**
 * Parent account with child profiles (client side, no tables): see docs/identity-parent-child.md.
 *
 * The list lives in the parent's auth `user_metadata.children_profiles`. The first child has the reserved id `main`
 * and uses the legacy storage scope of the account, so an account made before child profiles loses nothing:
 * it is read as one implicit child named from the old nickname.
 */

export const CHILDREN_METADATA_KEY = 'children_profiles';
export const MAIN_CHILD_ID = 'main';
export const MAX_CHILDREN = 6;
export const ACTIVE_CHILD_KEY_PREFIX = 'mathematico-active-child:';
export const ACTIVE_CHILD_CHANGED_EVENT = 'mathematico-active-child-changed';

export interface ChildProfile {
  id: string;
  /** Sanitized nickname; may be empty only for the first child. */
  name: string;
  /** Optional school grade (1..12), or null. */
  grade: number | null;
}

export interface ChildrenState {
  v: 1;
  children: ChildProfile[];
  /** Ids of removed children (tombstones), so a stale copy on another device cannot bring one back. */
  removed: string[];
}

export type ChildError = 'name' | 'duplicate' | 'limit' | 'last' | 'unknown';
export type ChildResult = { ok: true; state: ChildrenState; child: ChildProfile } | { ok: false; error: ChildError };

/** Suffix of the i18n key (primary.profile.children.<key>) that explains an error. */
export function childErrorKey(error: ChildError | 'unavailable' | 'failed'): string {
  switch (error) {
    case 'name':
      return 'nameRequired';
    case 'duplicate':
      return 'duplicate';
    case 'limit':
      return 'limit';
    case 'last':
      return 'removeLast';
    default:
      return 'failed';
  }
}

const ID_PATTERN = /^[a-z0-9]{1,16}$/;

export function sanitizeChildId(raw: unknown): string {
  return typeof raw === 'string' && ID_PATTERN.test(raw) ? raw : '';
}

export function sanitizeGrade(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 12 ? raw : null;
}

export function newChildId(random: () => number = Math.random): string {
  let id = '';
  while (id.length < 8) id += Math.floor(random() * 36).toString(36);
  return id === MAIN_CHILD_ID ? newChildId(random) : id;
}

function sameName(a: string, b: string): boolean {
  return a.length > 0 && a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

/** Makes whatever was stored safe: bad ids/names dropped, duplicates removed, capped; never returns an empty list. */
export function normalizeChildren(raw: unknown): ChildrenState {
  const src = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const removed = Array.isArray(src.removed)
    ? [...new Set(src.removed.map(sanitizeChildId).filter((id) => id.length > 0))].slice(-50)
    : [];
  const children: ChildProfile[] = [];
  if (Array.isArray(src.children)) {
    for (const item of src.children) {
      if (item === null || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const id = sanitizeChildId(entry.id);
      if (!id || removed.includes(id) || children.some((c) => c.id === id)) continue;
      const name = sanitizeNickname(entry.name);
      if (children.some((c) => sameName(c.name, name))) continue;
      children.push({ id, name, grade: sanitizeGrade(entry.grade) });
      if (children.length >= MAX_CHILDREN) break;
    }
  }
  if (children.length === 0) children.push({ id: MAIN_CHILD_ID, name: '', grade: null });
  return { v: 1, children, removed };
}

export interface ReadChildren {
  state: ChildrenState;
  /** False while the account only has the implicit legacy child (nothing stored yet). */
  persisted: boolean;
}

/** Reads the account's children; an account without any is migrated in memory to one child `main` named from the old nickname. */
export function readChildren(user: Pick<User, 'user_metadata'> | null | undefined): ReadChildren {
  const raw = user?.user_metadata?.[CHILDREN_METADATA_KEY];
  if (raw !== null && typeof raw === 'object') return { state: normalizeChildren(raw), persisted: true };
  const nickname = readUserProfile(user).nickname;
  return { state: { v: 1, children: [{ id: MAIN_CHILD_ID, name: nickname, grade: null }], removed: [] }, persisted: false };
}

export function addChild(state: ChildrenState, input: { name: string; grade?: number | null }, id: string = newChildId()): ChildResult {
  const name = sanitizeNickname(input.name);
  if (!name) return { ok: false, error: 'name' };
  if (state.children.length >= MAX_CHILDREN) return { ok: false, error: 'limit' };
  if (state.children.some((c) => sameName(c.name, name))) return { ok: false, error: 'duplicate' };
  const safeId = state.children.some((c) => c.id === id) || state.removed.includes(id) ? newChildId() : id;
  const child: ChildProfile = { id: safeId, name, grade: sanitizeGrade(input.grade) };
  return { ok: true, state: { ...state, children: [...state.children, child] }, child };
}

/** Renames and/or sets the grade. An empty name is only allowed for the first child (it means "not set"). */
export function updateChild(state: ChildrenState, id: string, patch: { name?: string; grade?: number | null }): ChildResult {
  const index = state.children.findIndex((c) => c.id === id);
  if (index < 0) return { ok: false, error: 'unknown' };
  const current = state.children[index];
  let name = current.name;
  if (patch.name !== undefined) {
    name = sanitizeNickname(patch.name);
    if (!name && index !== 0) return { ok: false, error: 'name' };
    if (state.children.some((c, i) => i !== index && sameName(c.name, name))) return { ok: false, error: 'duplicate' };
  }
  const grade = patch.grade === undefined ? current.grade : sanitizeGrade(patch.grade);
  const child: ChildProfile = { ...current, name, grade };
  const children = state.children.map((c, i) => (i === index ? child : c));
  return { ok: true, state: { ...state, children }, child };
}

/** Removes a child (a tombstone is kept). The last remaining child cannot be removed. */
export function removeChild(state: ChildrenState, id: string): ChildResult {
  const child = state.children.find((c) => c.id === id);
  if (!child) return { ok: false, error: 'unknown' };
  if (state.children.length <= 1) return { ok: false, error: 'last' };
  return {
    ok: true,
    child,
    state: { ...state, children: state.children.filter((c) => c.id !== id), removed: [...new Set([...state.removed, id])].slice(-50) },
  };
}

/** Merges two copies (e.g. ours and a fresh one from the server): union by id minus tombstones; `preferred` wins on a conflict. */
export function mergeChildren(preferred: ChildrenState, other: ChildrenState): ChildrenState {
  const removed = [...new Set([...preferred.removed, ...other.removed])];
  const byId = new Map<string, ChildProfile>();
  for (const c of [...preferred.children, ...other.children]) if (!byId.has(c.id)) byId.set(c.id, c);
  const order = [...preferred.children.map((c) => c.id), ...other.children.map((c) => c.id)];
  const children = [...new Set(order)].filter((id) => !removed.includes(id)).map((id) => byId.get(id)!);
  return normalizeChildren({ children, removed });
}

// ---------------------------------------------------------------- active + scope

/** The active child: the stored id when it still exists, else the first child. */
export function resolveActiveChild(state: ChildrenState, storedId: string | null | undefined): ChildProfile {
  return state.children.find((c) => c.id === storedId) ?? state.children[0];
}

/**
 * The id the local per-profile stores are keyed with: the user id itself for the first child (the legacy key, so existing
 * data is kept), `<userId>:child:<childId>` for the others.
 */
export function childLocalId(userId: string, childId: string): string {
  return childId === MAIN_CHILD_ID ? userId : `${userId}:child:${childId}`;
}

/** Wardrobe (fox) scope of a child; `user:<id>` for the first child is the legacy scope. */
export function childFoxScope(userId: string, childId: string): string {
  return `user:${childLocalId(userId, childId)}`;
}

/** The label of a child with an empty name. */
export function childDisplayName(child: ChildProfile, index: number, fallback: (n: number) => string): string {
  return child.name || fallback(index + 1);
}

export function activeChildKey(userId: string): string {
  return `${ACTIVE_CHILD_KEY_PREFIX}${userId}`;
}

export function readActiveChildId(userId: string, storage: Pick<Storage, 'getItem'> = localStorage): string | null {
  try {
    return sanitizeChildId(storage.getItem(activeChildKey(userId))) || null;
  } catch {
    return null;
  }
}

export function writeActiveChildId(userId: string, childId: string, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(activeChildKey(userId), childId);
  } catch {
    return false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ACTIVE_CHILD_CHANGED_EVENT));
  return true;
}

// ---------------------------------------------------------------- saving

export type SaveChildrenResult = { ok: true; state: ChildrenState } | { ok: false; error: 'unavailable' | 'failed' };

/**
 * Saves into the parent's metadata (top-level keys are shallow-merged by Supabase, so consent and the rest survive).
 * The first child's name is mirrored into `profile_settings.nickname` for older clients. Best effort re-read of the server copy
 * first, so a change made on another device is merged instead of overwritten. `extra` adds metadata keys in the same write.
 */
export async function saveChildren(
  client: Pick<SupabaseClient, 'auth'> | null,
  user: Pick<User, 'user_metadata'>,
  next: ChildrenState,
  extra: Record<string, unknown> = {},
): Promise<SaveChildrenResult> {
  if (!client) return { ok: false, error: 'unavailable' };
  let merged = next;
  try {
    const fresh = await client.auth.getUser();
    const freshUser = fresh?.data?.user;
    if (freshUser) {
      const remote = readChildren(freshUser);
      if (remote.persisted) merged = mergeChildren(next, remote.state);
    }
  } catch {
    /* keep our copy */
  }
  const existing = user.user_metadata?.[USER_METADATA_KEY];
  const base = existing !== null && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
  const main = merged.children.find((c) => c.id === MAIN_CHILD_ID);
  const data: Record<string, unknown> = { ...extra, [CHILDREN_METADATA_KEY]: merged };
  if (main) data[USER_METADATA_KEY] = { ...base, ...readUserProfile(user), nickname: main.name };
  try {
    const { error } = await client.auth.updateUser({ data });
    if (error) return { ok: false, error: 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
  return { ok: true, state: merged };
}

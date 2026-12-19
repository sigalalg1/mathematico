import { useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { AuthContext } from '../auth/authContextValue';
import { supabase } from '../lib/supabase';
import { foxStorageKey } from '../wardrobe/foxStore';
import { personalChoiceKey } from '../exam/practiceLevel';
import { lastChoicesKey } from '../topicsPicker/lastChoices';
import { savedListKey } from '../exam/examComposer';
import {
  ACTIVE_CHILD_CHANGED_EVENT,
  MAIN_CHILD_ID,
  activeChildKey,
  addChild,
  childFoxScope,
  childLocalId,
  readChildren,
  removeChild,
  resolveActiveChild,
  saveChildren,
  updateChild,
  writeActiveChildId,
  type ChildError,
  type ChildProfile,
  type ChildrenState,
} from './childProfiles';

/** Key inside `user_metadata` for the fox states of the children other than the first. */
export const CHILDREN_FOX_METADATA_KEY = 'children_fox';

function subscribeActive(onChange: () => void): () => void {
  window.addEventListener(ACTIVE_CHILD_CHANGED_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(ACTIVE_CHILD_CHANGED_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function useStoredActiveId(userId: string | null): string | null {
  const raw = useSyncExternalStore(
    subscribeActive,
    () => {
      if (!userId) return '';
      try {
        return localStorage.getItem(activeChildKey(userId)) ?? '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  return raw || null;
}

export interface ActiveProfile {
  /** The signed-in parent, or null for a guest. */
  user: User | null;
  /** All children of the account (empty for a guest). */
  children: ChildProfile[];
  /** The active child, or null for a guest. */
  active: ChildProfile | null;
  /** Id for the local per-profile stores (user id, user:child key, or null for a guest). */
  localId: string | null;
  /** Wardrobe scope: `guest`, or the active child's scope. */
  foxScope: string;
}

function buildProfile(user: User | null, state: ChildrenState | null, storedId: string | null): ActiveProfile {
  if (!user || !state) return { user: null, children: [], active: null, localId: null, foxScope: 'guest' };
  const active = resolveActiveChild(state, storedId);
  return { user, children: state.children, active, localId: childLocalId(user.id, active.id), foxScope: childFoxScope(user.id, active.id) };
}

/** Read-only view of who is practicing now. Tolerates a missing provider (then: guest). */
export function useActiveProfile(): ActiveProfile {
  const user = useContext(AuthContext)?.user ?? null;
  const storedId = useStoredActiveId(user?.id ?? null);
  return useMemo(() => buildProfile(user, user ? readChildren(user).state : null, storedId), [user, storedId]);
}

/** Local per-profile store id: replaces `user?.id ?? null` for stores that only live in localStorage. */
export function useLocalProfileId(): string | null {
  return useActiveProfile().localId;
}

/** Removes everything this device kept for a child (the account copy is written by the caller). */
export function clearChildLocalData(userId: string, childId: string): void {
  const localId = childLocalId(userId, childId);
  const keys = [foxStorageKey(childFoxScope(userId, childId)), personalChoiceKey(localId), lastChoicesKey(localId), savedListKey(localId)];
  try {
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    /* blocked storage: nothing to clear */
  }
}

export type ChildActionResult = { ok: true } | { ok: false; error: ChildError | 'unavailable' | 'failed' };

export interface UseChildProfiles extends ActiveProfile {
  /** True for a signed-in parent (guests have no child profiles). */
  enabled: boolean;
  add: (name: string, grade: number | null) => Promise<ChildActionResult>;
  /** Renames and/or sets the grade of a child. */
  update: (id: string, patch: { name?: string; grade?: number | null }) => Promise<ChildActionResult>;
  remove: (id: string) => Promise<ChildActionResult>;
  /** Switches the active child on this device. */
  select: (id: string) => void;
}

export function useChildProfiles(): UseChildProfiles {
  const user = useContext(AuthContext)?.user ?? null;
  const storedId = useStoredActiveId(user?.id ?? null);
  const [saved, setSaved] = useState<{ forUser: User; state: ChildrenState } | null>(null);

  // After a successful save the merged copy is used until the auth user object is replaced by the refreshed one.
  const state: ChildrenState | null = useMemo(() => {
    if (!user) return null;
    if (saved && saved.forUser === user) return saved.state;
    return readChildren(user).state;
  }, [user, saved]);

  const base = useMemo(() => buildProfile(user, state, storedId), [user, state, storedId]);

  const persist = useCallback(
    async (next: ChildrenState, extra: Record<string, unknown> = {}): Promise<ChildActionResult> => {
      if (!user) return { ok: false, error: 'unavailable' };
      const result = await saveChildren(supabase, user, next, extra);
      if (!result.ok) return result;
      setSaved({ forUser: user, state: result.state });
      return { ok: true };
    },
    [user],
  );

  const add = useCallback(
    async (name: string, grade: number | null): Promise<ChildActionResult> => {
      if (!state) return { ok: false, error: 'unavailable' };
      const result = addChild(state, { name, grade });
      if (!result.ok) return result;
      return persist(result.state);
    },
    [state, persist],
  );

  const update = useCallback(
    async (id: string, patch: { name?: string; grade?: number | null }): Promise<ChildActionResult> => {
      if (!state) return { ok: false, error: 'unavailable' };
      const result = updateChild(state, id, patch);
      if (!result.ok) return result;
      return persist(result.state);
    },
    [state, persist],
  );

  const remove = useCallback(
    async (id: string): Promise<ChildActionResult> => {
      if (!state || !user) return { ok: false, error: 'unavailable' };
      const result = removeChild(state, id);
      if (!result.ok) return result;
      // Drop the account copy of this child's fox in the same write (null removes a metadata key).
      const extra: Record<string, unknown> = {};
      if (id === MAIN_CHILD_ID) extra.fox_state = null;
      else {
        const all = user.user_metadata?.[CHILDREN_FOX_METADATA_KEY];
        const rest = all !== null && typeof all === 'object' ? { ...(all as Record<string, unknown>) } : {};
        delete rest[id];
        extra[CHILDREN_FOX_METADATA_KEY] = rest;
      }
      const done = await persist(result.state, extra);
      if (done.ok) {
        clearChildLocalData(user.id, id);
        if (base.active?.id === id) writeActiveChildId(user.id, result.state.children[0].id);
      }
      return done;
    },
    [state, user, persist, base.active?.id],
  );

  const select = useCallback(
    (id: string) => {
      if (user) writeActiveChildId(user.id, id);
    },
    [user],
  );

  return { ...base, enabled: Boolean(user), add, update, remove, select };
}

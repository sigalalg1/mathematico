import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { CHILDREN_FOX_METADATA_KEY, useActiveProfile } from '../profile/useChildProfiles';
import { MAIN_CHILD_ID } from '../profile/childProfiles';
import {
  FOX_CHANGED_EVENT,
  FOX_METADATA_KEY,
  emptyFoxState,
  foxStatesEqual,
  foxStorageKey,
  mergeFoxStates,
  normalizeFoxState,
  readFox,
  purchaseItem,
  recordPractice,
  updateFox,
  writeFox,
  type FoxState,
  type PracticeOutcome,
  type PurchaseOutcome,
} from './foxStore';

/** The profile scope of the wardrobe: the signed-in user's id, else this device's guest profile. */
export function foxScopeOf(user: Pick<User, 'id'> | null | undefined): string {
  return user?.id ? `user:${user.id}` : 'guest';
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(FOX_CHANGED_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(FOX_CHANGED_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function rawSnapshot(scope: string): string {
  try {
    return localStorage.getItem(foxStorageKey(scope)) ?? '';
  } catch {
    return '';
  }
}

/** Best effort: never throws, never blocks the screen. */
async function pushToUser(user: Pick<User, 'user_metadata'>, state: FoxState, childId: string = MAIN_CHILD_ID): Promise<void> {
  if (!supabase) return;
  try {
    if (childId === MAIN_CHILD_ID) {
      await supabase.auth.updateUser({ data: { [FOX_METADATA_KEY]: state } });
    } else {
      // Top-level metadata keys are replaced whole, so the other children's copies are sent along.
      const all = user.user_metadata?.[CHILDREN_FOX_METADATA_KEY];
      const others = all !== null && typeof all === 'object' ? (all as Record<string, unknown>) : {};
      await supabase.auth.updateUser({ data: { [CHILDREN_FOX_METADATA_KEY]: { ...others, [childId]: state } } });
    }
  } catch {
    /* local state is kept; it is pushed again on the next change */
  }
}

export interface UseFox {
  scope: string;
  state: FoxState;
  /** Saves look + dance. Returns false when the device refused the write. */
  saveChoices: (look: Record<string, string>, dance: string) => boolean;
  /** Buys an item with tokens (never twice, never below zero). */
  buy: (id: string) => PurchaseOutcome;
  /** Counts a practice and pays its tokens (idempotent per session id). */
  recordPractice: (sessionId: string, answered: number, correct: number) => PracticeOutcome;
}

export function useFox(): UseFox {
  // Tolerates a missing provider (isolated renders): then this device's guest profile.
  const { user, active, foxScope: scope } = useActiveProfile();
  const childId = active?.id ?? MAIN_CHILD_ID;
  const raw = useSyncExternalStore(subscribe, () => rawSnapshot(scope), () => '');
  const state = useMemo(() => {
    if (!raw) return emptyFoxState();
    try {
      return normalizeFoxState(JSON.parse(raw));
    } catch {
      return readFox(scope);
    }
  }, [raw, scope]);

  // Signed in: merge what the account holds with this device, both ways, once per change.
  const remoteRaw =
    childId === MAIN_CHILD_ID
      ? user?.user_metadata?.[FOX_METADATA_KEY]
      : (user?.user_metadata?.[CHILDREN_FOX_METADATA_KEY] as Record<string, unknown> | null | undefined)?.[childId];
  useEffect(() => {
    if (!user || remoteRaw === undefined) return;
    const remote = normalizeFoxState(remoteRaw);
    const local = readFox(scope);
    const merged = mergeFoxStates(local, remote);
    if (!foxStatesEqual(merged, local)) writeFox(scope, merged);
    if (!foxStatesEqual(merged, remote)) void pushToUser(user, merged, childId);
  }, [user, remoteRaw, scope, childId]);

  const push = useCallback(
    (next: FoxState) => {
      if (user) void pushToUser(user, next, childId);
    },
    [user, childId],
  );

  const saveChoices = useCallback(
    (look: Record<string, string>, dance: string) => {
      const next = updateFox(scope, (s) => ({ ...s, look, dance }));
      push(next);
      return foxStatesEqual(readFox(scope), next);
    },
    [scope, push],
  );

  const buy = useCallback(
    (id: string) => {
      const outcome = purchaseItem(scope, id);
      if (outcome.status === 'bought') push(outcome.state);
      return outcome;
    },
    [scope, push],
  );

  const record = useCallback(
    (sessionId: string, answered: number, correct: number) => {
      const outcome = recordPractice(scope, sessionId, answered, correct);
      if (outcome.counted) push(outcome.state);
      return outcome;
    },
    [scope, push],
  );

  return { scope, state, saveChoices, buy, recordPractice: record };
}

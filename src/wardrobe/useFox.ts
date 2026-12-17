import { useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { AuthContext } from '../auth/authContextValue';
import { supabase } from '../lib/supabase';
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
async function pushToUser(user: Pick<User, 'user_metadata'>, state: FoxState): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.updateUser({ data: { [FOX_METADATA_KEY]: state } });
  } catch {
    /* local state is kept; it is pushed again on the next change */
  }
  void user;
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
  const user = useContext(AuthContext)?.user ?? null;
  const scope = foxScopeOf(user);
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
  const remoteRaw = user?.user_metadata?.[FOX_METADATA_KEY];
  useEffect(() => {
    if (!user || remoteRaw === undefined) return;
    const remote = normalizeFoxState(remoteRaw);
    const local = readFox(scope);
    const merged = mergeFoxStates(local, remote);
    if (!foxStatesEqual(merged, local)) writeFox(scope, merged);
    if (!foxStatesEqual(merged, remote)) void pushToUser(user, merged);
  }, [user, remoteRaw, scope]);

  const push = useCallback(
    (next: FoxState) => {
      if (user) void pushToUser(user, next);
    },
    [user],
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

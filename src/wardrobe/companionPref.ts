import { useCallback, useContext, useSyncExternalStore } from 'react';
import { AuthContext } from '../auth/authContextValue';
import { foxScopeOf } from './useFox';

/*
 * "The fox keeps me company while I practise": a per-profile on/off switch, default ON. Kept in its own local key (not in the
 * fox state, so the token ledger and its merge rules stay untouched): `mathematico-companion:v1:<scope>` = "off" when off.
 */

export const COMPANION_CHANGED_EVENT = 'mathematico-companion-changed';

export function companionStorageKey(scope: string): string {
  return `mathematico-companion:v1:${scope}`;
}

export function readCompanionEnabled(scope: string, storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    return storage.getItem(companionStorageKey(scope)) !== 'off';
  } catch {
    return true;
  }
}

export function writeCompanionEnabled(scope: string, enabled: boolean): void {
  try {
    if (enabled) localStorage.removeItem(companionStorageKey(scope));
    else localStorage.setItem(companionStorageKey(scope), 'off');
  } catch {
    /* the device refused: the switch simply does not stick */
  }
  window.dispatchEvent(new Event(COMPANION_CHANGED_EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(COMPANION_CHANGED_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(COMPANION_CHANGED_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useCompanionPref(): { enabled: boolean; setEnabled: (value: boolean) => void } {
  const scope = foxScopeOf(useContext(AuthContext)?.user ?? null);
  const enabled = useSyncExternalStore(subscribe, () => readCompanionEnabled(scope), () => true);
  const setEnabled = useCallback((value: boolean) => writeCompanionEnabled(scope, value), [scope]);
  return { enabled, setEnabled };
}

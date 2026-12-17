import { emptyFoxState, openItemIds, readFox, updateFox, writeFox } from '../wardrobe/foxStore';
import { WARDROBE_ITEMS } from '../wardrobe/manifest';

/*
 * Adapters between the test-mode actions and the CURRENT wardrobe store (src/wardrobe/foxStore.ts, local storage only).
 * When the tokens system (#146) changes the store or the manifest, only this file needs to follow; the actions
 * in actions.ts call these functions and nothing else. Every change keeps a one-step backup in this tab so
 * "undo" can bring the previous state back.
 */

const backupKey = (scope: string) => `mathematico-test-fox-backup:${scope}`;

function tab(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function saveBackup(scope: string): void {
  tab()?.setItem(backupKey(scope), JSON.stringify(readFox(scope)));
}

export function hasFoxBackup(scope: string): boolean {
  return tab()?.getItem(backupKey(scope)) != null;
}

/** Opens every wardrobe item. Returns how many were newly opened (0 when everything already was: nothing changes). */
export function unlockAllItems(scope: string): number {
  const open = openItemIds(readFox(scope));
  const closed = WARDROBE_ITEMS.map((item) => item.id).filter((id) => !open.has(id));
  if (closed.length === 0) return 0;
  saveBackup(scope);
  updateFox(scope, (state) => ({
    ...state,
    unlocked: [...state.unlocked, ...closed],
    fresh: [...state.fresh, ...closed.filter((id) => !state.fresh.includes(id))],
  }));
  return closed.length;
}

/** Back to a brand-new fox: no practices, no unlocked items, default look and dance. False when it already was. */
export function resetFoxState(scope: string): boolean {
  const state = readFox(scope);
  if (JSON.stringify(state) === JSON.stringify(emptyFoxState())) return false;
  saveBackup(scope);
  return writeFox(scope, emptyFoxState());
}

/** Restores the state from before the last unlock/reset of this tab. False when there is nothing to restore. */
export function undoFoxChange(scope: string): boolean {
  const store = tab();
  const raw = store?.getItem(backupKey(scope));
  if (!store || raw == null) return false;
  try {
    const ok = writeFox(scope, JSON.parse(raw));
    if (ok) store.removeItem(backupKey(scope));
    return ok;
  } catch {
    return false;
  }
}

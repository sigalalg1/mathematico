import { TOKENS_CONFIG } from '../wardrobe/tokensConfig';
import { balanceOf, emptyFoxState, readFox, updateFox, writeFox } from '../wardrobe/foxStore';
import { WARDROBE_ITEMS } from '../wardrobe/manifest';

/*
 * Adapters between the test-mode actions and the CURRENT wardrobe store (src/wardrobe/foxStore.ts, v2 token ledger,
 * local storage only). If the store or the manifest changes again, only this file needs to follow; actions.ts calls
 * these functions and nothing else. Every change keeps a one-step backup in this tab so "undo" can restore it.
 * Balance = earned - spent, so tokens are changed through `earned` (spent is history and stays).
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

/** Amounts the "set balance" shortcuts offer. */
export const SET_BALANCE_AMOUNTS = [1000, 20000] as const;
export const ADD_TOKENS_AMOUNT = 100;

export function currentBalance(scope: string): number {
  return balanceOf(readFox(scope));
}

/** Opens (owns) every wardrobe item without paying. Returns how many were newly owned; 0 changes nothing. */
export function unlockAllItems(scope: string): number {
  const owned = new Set(readFox(scope).owned);
  const closed = WARDROBE_ITEMS.map((item) => item.id).filter((id) => !owned.has(id));
  if (closed.length === 0) return 0;
  saveBackup(scope);
  updateFox(scope, (state) => ({ ...state, owned: [...state.owned, ...closed] }));
  return closed.length;
}

/** Adds tokens to the balance. Returns the new balance. */
export function addTokens(scope: string, amount: number): number {
  saveBackup(scope);
  return balanceOf(updateFox(scope, (state) => ({ ...state, earned: state.earned + Math.max(0, Math.floor(amount)) })));
}

/** Sets the balance to exactly `target` (earned = spent + target). False when it already was that. */
export function setBalance(scope: string, target: number): boolean {
  const goal = Math.max(0, Math.floor(target));
  if (currentBalance(scope) === goal) return false;
  saveBackup(scope);
  updateFox(scope, (state) => ({ ...state, earned: state.spent + goal }));
  return true;
}

/** Forgets what was paid today, so practices pay tokens again up to the daily cap. False when nothing was paid today. */
export function resetDailyCap(scope: string): boolean {
  const state = readFox(scope);
  if (state.day === '' && state.dayEarned === 0) return false;
  saveBackup(scope);
  updateFox(scope, (s) => ({ ...s, day: '', dayEarned: 0 }));
  return true;
}

/** The daily cap in tokens (for messages). */
export function dailyCap(): number {
  return TOKENS_CONFIG.dailyCap;
}

/** Back to a brand-new fox: starting balance, no owned items, no practices, default look and dance. False when it already was. */
export function resetFoxState(scope: string): boolean {
  if (JSON.stringify(readFox(scope)) === JSON.stringify(emptyFoxState())) return false;
  saveBackup(scope);
  return writeFox(scope, emptyFoxState());
}

/** Restores the state from before the last change of this tab. False when there is nothing to restore. */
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

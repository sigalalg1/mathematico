import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { getActiveBand } from '../bands/bands';

/**
 * Test mode (issue #156): a floating owner-only panel in the primary app with shortcuts for testing.
 *
 * ONE switch for production: `TEST_MODE_ENABLED`. It is true unless the build sets `VITE_TEST_MODE=0`
 * (e.g. `VITE_TEST_MODE=0 vite build`); with it false nothing in this module ever turns the mode on.
 */
export const TEST_MODE_ENABLED: boolean = import.meta.env.VITE_TEST_MODE !== '0';

/** `?test=1` turns the mode on for this tab, `?test=0` turns it off. */
export const TEST_MODE_PARAM = 'test';
export const TEST_MODE_STORAGE_KEY = 'mathematico-test-mode';
const CHANGED_EVENT = 'mathematico-test-mode-changed';

function tabStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** True only when the switch is on, this is the primary band, and `?test=1` was used in this tab. */
export function isTestModeOn(): boolean {
  if (!TEST_MODE_ENABLED || getActiveBand() !== 'primary') return false;
  return tabStorage()?.getItem(TEST_MODE_STORAGE_KEY) === '1';
}

/**
 * Reads `?test=1|0` from a query string and remembers it in this tab (sessionStorage, so a new tab starts off).
 * Anything else leaves the state alone. Returns true when the stored state changed. Idempotent.
 */
export function applyTestParam(search: string): boolean {
  if (!TEST_MODE_ENABLED || getActiveBand() !== 'primary') return false;
  const store = tabStorage();
  if (!store) return false;
  const value = new URLSearchParams(search).get(TEST_MODE_PARAM);
  if (value !== '1' && value !== '0') return false;
  const wasOn = store.getItem(TEST_MODE_STORAGE_KEY) === '1';
  if (value === '1' && !wasOn) store.setItem(TEST_MODE_STORAGE_KEY, '1');
  else if (value === '0' && wasOn) store.removeItem(TEST_MODE_STORAGE_KEY);
  else return false;
  window.dispatchEvent(new Event(CHANGED_EVENT));
  return true;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => window.removeEventListener(CHANGED_EVENT, onChange);
}

/**
 * Whether test mode is on in this tab. Also picks the `?test=` variable up on every client-side navigation
 * (the router location), so `?test=1` works on any page. Must be rendered inside the router.
 */
export function useTestMode(): boolean {
  const { search } = useLocation();
  useEffect(() => {
    applyTestParam(search);
  }, [search]);
  return useSyncExternalStore(subscribe, isTestModeOn, () => false);
}

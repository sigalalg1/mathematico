const KEY = 'cx-stale-chunk-reload';
/** One reload per this window, so a genuinely broken deploy can never loop. */
const MIN_GAP_MS = 30_000;

/**
 * After a new deploy an open tab still points at old lazy chunks that no longer exist, so the next page
 * opens blank. Vite reports that as `vite:preloadError`: reload once to pick up the new build.
 */
export function reloadOnStaleChunk(target: Window = window, reload: () => void = () => target.location.reload()): void {
  target.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    let last = 0;
    try {
      last = Number(target.sessionStorage.getItem(KEY) ?? 0);
    } catch {
      // Storage blocked: fall through and reload once per event burst below.
    }
    if (Date.now() - last < MIN_GAP_MS) return;
    try {
      target.sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // cannot guard against a loop without storage; stay put rather than risk reloading forever
    }
    reload();
  });
}

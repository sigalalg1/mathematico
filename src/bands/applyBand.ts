import { BANDS, getActiveBand } from './bands';

/**
 * Theme hook: tags <html> with `data-band` so src/styles/bands.css (and later a
 * real per-band theme) can key off it. Left unset when no band is active so the
 * all-grades app looks exactly as before.
 */
export function applyBandToDocument(root: HTMLElement = document.documentElement): void {
  const band = getActiveBand();
  if (band === null) {
    delete root.dataset.band;
    return;
  }
  root.dataset.band = BANDS[band].themeId;
}

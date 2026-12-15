import { defineConfig, devices } from '@playwright/test';

// PW_PORT lets parallel worktrees each preview their own build without clashing on one port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const BASE_URL = `http://127.0.0.1:${PORT}`;
// Second preview with VITE_LICENSING=on baked in (used only by e2e/licensing.spec.ts).
const LICENSING_PORT = Number(process.env.PW_LICENSING_PORT ?? PORT + 10);
const LICENSING_URL = `http://127.0.0.1:${LICENSING_PORT}`;
// One preview per app band (VITE_BAND is baked in at build time); used by e2e/bands.spec.ts.
const PRIMARY_PORT = Number(process.env.PW_PRIMARY_PORT ?? PORT + 20);
const PRIMARY_URL = `http://127.0.0.1:${PRIMARY_PORT}`;
const MIDDLE_PORT = Number(process.env.PW_MIDDLE_PORT ?? PORT + 30);
const MIDDLE_URL = `http://127.0.0.1:${MIDDLE_PORT}`;

/**
 * A small, high-value end-to-end suite. It runs against the real production
 * build via `vite preview`, so it also proves the build output works and that
 * deep links resolve.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      // Licensing is decided at build time (VITE_LICENSING), so the flag-on
      // specs get their own build in dist-licensing (gitignored) and port.
      command: `VITE_LICENSING=on npx vite build --outDir dist-licensing && npx vite preview --outDir dist-licensing --host 127.0.0.1 --port ${LICENSING_PORT} --strictPort`,
      url: LICENSING_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `VITE_BAND=primary npx vite build --outDir dist-primary && npx vite preview --outDir dist-primary --host 127.0.0.1 --port ${PRIMARY_PORT} --strictPort`,
      url: PRIMARY_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `VITE_BAND=middle npx vite build --outDir dist-middle && npx vite preview --outDir dist-middle --host 127.0.0.1 --port ${MIDDLE_PORT} --strictPort`,
      url: MIDDLE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});

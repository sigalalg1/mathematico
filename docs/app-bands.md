# App bands: two PWAs from one codebase

Mathletica ships as two apps built from this one repository:

| Band | Grades | Placeholder name | Subdomain (planned) |
| --- | --- | --- | --- |
| `primary` | 1-6 (יסודי) | חשבוניקס (Cheshbonix); design: docs/primary-design/ | `primary.<domain>` |
| `middle` | 7-9 (חטיבה) | Mathletica חטיבה | `middle.<domain>` |

With `VITE_BAND` unset the build is the all-grades app, identical to before (same manifest, same service worker, all grades). Nothing changes for current users or tests.

## Single source of truth

`src/bands/bandConfig.ts` holds the band table (grades, he/en names, theme id, manifest values, link to the other app) and `bandForGrade`. `src/bands/bands.ts` adds the runtime selection: `getActiveBand()` (from `import.meta.env.VITE_BAND`), `isGradeInBand()`, and `setActiveBandOverride()` for tests. The licensing display bands (`gradeToAgeBand`) derive from this table. All names, colours and the other-app URLs are placeholders: edit them there only.

## Building

```
npm run build            # all grades (unchanged)
npm run build:primary    # = VITE_BAND=primary, grades 1-6
npm run build:middle     # = VITE_BAND=middle, grades 7-9
```

Output goes to `dist/`. For local checks use `--outDir` (`dist-primary` and `dist-middle` are gitignored and used by `e2e/bands.spec.ts`).

What a band build changes:

- Home and grade lists show only that band's grades; `/grade/<other>` and any deeper path of the other band show a small "this grade is in the other app" page linking to `otherAppUrl`; unknown paths go home.
- Routes are lazy (`src/routes/*Routes.tsx`). The other band's route table, training activities and i18n fragments sit behind compile-time `VITE_BAND` checks, so they are not bundled.
- `build/bandPwa.ts` (Vite plugin) writes `manifest.webmanifest` and `sw.js` for the band: name, short name, colours, `start_url`/`scope` `/`, per-band icons, and a service worker cache named `mathletica-<band>-shell-v1` (the two apps never share caches). It also retitles `index.html` and points icon links at `/brand/<band>/`.
- `<html data-band="primary|middle">` is set (unset with no band) and `src/styles/bands.css` declares `--band-accent`. This is only the hook for a later theme layer; no component is restyled.

### Bundle sizes (production build, minified)

| Build | Main chunk | Total JS | Total JS (gzip) | Chunks |
| --- | --- | --- | --- | --- |
| before (old single bundle) | 4,805 kB | 4,805 kB | 1,209 kB | 1 |
| no band (lazy routes) | 325 kB | 4,800 kB | 1,335 kB | 262 |
| primary | 281 kB | 2,941 kB | 842 kB | 138 |
| middle | 296 kB | 3,714 kB | 1,031 kB | 131 |

The largest remaining chunks are the i18n resources (both languages are loaded eagerly) and the training activity registry.

## Netlify: two sites from one repo

Do this in the Netlify UI (nothing in the repo runs the Netlify CLI).

1. Site 1 "primary": link the repo, build command `npm run build:primary` (or keep `npm run build` and set env `VITE_BAND=primary`), publish `dist`. Add custom domain `primary.<domain>`.
2. Site 2 "middle": link the same repo, build command `npm run build:middle` (or env `VITE_BAND=middle`), publish `dist`. Add custom domain `middle.<domain>`.
3. `netlify.toml` is valid for both sites as is (`npm run build`, publish `dist`, SPA fallback). Because env vars are set per site, the same file serves both.
4. Any other env the app needs (Supabase keys, `VITE_LICENSING`) must be set on both sites.

Each subdomain is a separate origin, so each gets its own manifest, service worker, install prompt and local storage. Users do not share local progress between the two apps.

## What the owner must configure

- Register/choose the domain and create DNS records (CNAME) for `primary.` and `middle.` pointing at the two Netlify sites.
- Create the two Netlify sites and set env vars as above.
- Replace the placeholder `otherAppUrl` values in `src/bands/bandConfig.ts` with the real subdomains.
- Decide final app names, short names and theme colours (`bandConfig.ts`).
- Provide final icons: replace the files in `public/brand/primary/` and `public/brand/middle/` (192, 512, apple-touch 180 px PNG, plus the SVG). Current ones are placeholder recolours of the existing mark (primary keeps the current colours, middle is blue/orange).
- Supabase: add both origins to the allowed redirect URLs/site URLs for auth and password reset.

## Open items

- Auth and progress are per origin: a user signed in on one app is not signed in on the other (same Supabase account, separate sessions). Decide whether that is acceptable.
- Licensing is per grade and unchanged; no payment work is part of this.
- i18n loads Hebrew and English for the band together; loading the non-active language lazily would cut size further.
- The home "continue training" lookup and `allGames`/`findGame` are not band-filtered (history is per origin so this does not show other-band items in practice).
- A real theme layer (per-band look) is not built; only the `data-band` hook and CSS variables exist.
- Grades 8-9 have no content yet; the middle app lists only grade 7 until they do.
- The grade `/grade/N` other-app link target is a placeholder until the domain exists.

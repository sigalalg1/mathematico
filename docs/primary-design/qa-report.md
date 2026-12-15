# חשבוניקס, phase D QA report

Build under test: `VITE_BAND=primary` (`dist-primary`, served with `vite preview` on 127.0.0.1:4391), branch `feature/primary-redesign-d`.
Tooling (kept outside the repo, in the session scratchpad `design/qa-d/`): `crawl.mjs` (Playwright crawler + in-page audit), `flow.mjs` (child flow with real clicks), `report.json` / `report-before.json` (machine-readable), `shots/` (screenshots). The scripts are throw-away QA tooling; the lasting regression guard is `e2e/primaryQa.spec.ts`.

## Coverage

- **102 routes** discovered by following every link from `/`, `/start` and the grade hubs (grades 1-8 probed), plus every static route in `primaryRoutes.tsx`: `/`, `/start`, `/account` (+ `?mode=signUp`), `/reset-password`, `/activity`, `/privacy`, `/terms`, `/grade/1..8` (1, 5, 6 redirect to the welcome screen because they have no content; 7/8 show the other-app notice), unknown paths (redirect to the welcome screen), Grade 2 hub + 4 activities, Grade 3 hub + 12 activities, Grade 4 hubs (fractions part 1 + 9 activities, simple fractions, division with remainder, multiplication hub + tables + basketball + balloon shooter, penalty shootout, decimals hub + 8 skills + diagnostic + mock exam, geometry hub + 16 units x (unit + lesson)).
- **6 viewports** (360x740, 390x844, 768x1024, 1024x768, 1280x800, 1920x1080) x **2 languages** (he, en; language set through the app's own `mathematico-language` storage key that `setLanguage` writes) = **1224 page visits** per run.
- Checks per visit: horizontal overflow (with offending elements), console / page errors, failed requests, raw i18n keys, clipped text (overflow hidden/ellipsis), touch targets under 44px at widths up to 768 (SVG internals ignored, inputs measured by their label, inline text links reported separately), keyboard focus ring (7 Tab presses at 390 and 1280), math direction (Hebrew text containing expressions, pure-math blocks in RTL), computed WCAG contrast of every text node against its effective opaque background (skipped over images/gradients), and leftovers of the old dark/neon look (large dark surfaces outside the known game scenes, old mint colour).
- Child flow (real clicks, 390x844 and 1280x800, he and en = 4 runs, 15 steps each): welcome -> "מתחילים להתאמן" -> `/start` -> grade 2 -> topic -> activity setup -> shortest set -> answer every question correctly (balloon game) -> summary (mascot) -> "ההתקדמות שלי" scoreboard shows the new session -> account -> sign-up tab + consent checkbox (focus, toggling, 44px target) -> forgot password -> unknown path (redirects home). Result: 0 failed steps, 0 page/console errors.

## Findings, before and after

Counts are page visits (of 1224) with at least one finding of that type.

| Type | Before | After | Notes |
| --- | --- | --- | --- |
| Horizontal overflow | 0 | 0 | |
| Console / page errors | 0 | 0 | |
| Raw i18n keys | 0 | 0 | |
| Missing focus ring (Tab) | 0 | 0 | |
| Touch targets < 44px | 56 | 0 | legal links 32px, consent checkbox 26px, sound toggle 35px wide |
| Clipped text | 192 | 0 | back-link label truncated to an ellipsis (on tablet to ~7px) |
| Contrast | 60 (flagged) | 0 | white on teal 3.95:1 and on orange 3.03:1 (angle / triangle games); see also manual finding below |
| Old dark/neon look | 156 | 0 | the tool flagged the navy prompt panels (`.geo-prompt`, `.geo-riddle`, `.fp-prompt`) of the Grade 3/4 game scenes; reviewed, they sit on a bright sky scene and are kept by design (scene exception) |
| Math direction | 18 | 18 | one string ("חוצים את העשרת: 7+5, 15−7"); verified on a 3x screenshot: it renders correctly in RTL reading order (first expression on the right). Heuristic false positive, no fix needed |

Findings the tool could not see, found while reviewing screenshots (all fixed):

1. **Header overlap on phones and tablets.** Icon-only tabs (cryptic "+" glyph) were crowded next to the logo; on `/account` and Grade 3 at 360px the active pill overlapped the wordmark, the English wordmark was cut ("Cheshboni"), and at 600-860px the three tabs took 520px so the back link collapsed to ~7px of text.
2. **Loud pastel gradients** on the Grade 3 activity list (12 full-colour cards) and Grade 4 hubs.
3. **Grade 4 geometry lessons**: pale-yellow section labels ("מה זה?", "דוגמה", "זה לא...") were about 1.3:1 on cream (the crawler's colour parser missed `color-mix` backgrounds at first; fixed in the tool afterwards), and solid mint buttons / step dots were the old neon accent.
4. Welcome "מה כבר יודעים?" card was squeezed at 360px in English (tag next to a 4-line text).

## Fixes (all primary-only, in `src/styles/primary-polish.css`, imported last from `main.tsx`)

Design (no behaviour):
- Header up to 860px: row 1 = logo, back link (text restored, wraps instead of truncating), language; row 2 = three equal tabs with icon above a short label (>= 44px, 52px on phones). The active tab icon follows the white text colour.
- Activity tiles (grades 3/4): white cards with a purple-line border; the pastel only tints the number chip and icon tile.
- 44px targets under 768px for legal links, consent row and sound toggle.
- Contrast: answer buttons of the angle/triangle games `#0f766e` and `#b45309` (>= 4.9:1 with white).
- Grade 4 geometry: solid mint buttons/step dots become brand purple, pale pastel text becomes a deep orange ink, hub icon purple.
- Welcome "soon" card wraps the tag below the text at <= 420px.

Behaviour: none. One tiny structural change in `main.tsx`: the primary stylesheets are now imported sequentially (awaited one after another) so the cascade order is deterministic with the new polish file last. No logic, routes, data, engines, answer checking, storage or permissions were touched. `e2e/primaryQa.spec.ts` was added (no overflow at 360px on 5 primary routes, header tab labels visible and >= 44px).

## Grade 2 and Grade 3 hubs (detail review)

- Grade 2 `/grade/2` and `/grade/2/arithmetic-fluency`: row card hub, setup cards with check badges, balloon game scene (dark scene kept by design), feedback strip with icon + text, summary with mascot. No findings after the header fix. The only content on the hub is one topic (shown as a single card; this is the existing data).
- Grade 3 `/grade/3` and the geometry hub (12 activities): was a wall of pastel gradients with a clipped header on phones; now calm white cards. Game scenes (sky/meadow) with navy prompt panels are consistent and readable; answer buttons now pass contrast.
- Shared states: unknown paths (redirect home, there is no dedicated 404 page), other-app notice for grades 7+ (`BandNotFound`), `RouteFallback` (bouncing dots), account error/info banners, scoreboard empty state: all rendered and reviewed at 360 and 1280, he and en.

## Remaining gaps and blocked items

- **Missing capabilities (documented, not faked):** child profiles and selector, parent area / dashboard, "מה כבר יודעים?" skills check (card is shown disabled with "בקרוב"), achievements / milestones / mastery model (needs an agreed calculation first), hints, a pause button, adaptive "האימון הבא שלי" recommendations.
- **Owner must supply:** final logo/wordmark, mascot illustration set (celebrate, encouraging, thinking, sleeping), a self-hosted rounded Hebrew font (e.g. `@fontsource/rubik`; system fallback is used now), PWA icons (`public/brand/primary/*` are still old recolours), sign-off on manifest colours, legal copy (still says "Mathletica").
- **Not exercisable here:** sign-up / sign-in / forgot-password submit is disabled in this build because no Supabase backend is configured (`isConfigured` false), so server-side validation messages could not be exercised; the form, tabs, consent checkbox (toggle, focus, target size) and layout were verified. Re-test with a configured backend.
- Grade 1, 5 and 6 have no hub content: `/grade/1`, `/grade/5`, `/grade/6` redirect to the welcome screen (existing behaviour); nothing to review.
- The dark game scenes (balloons, penalty stadium, basketball, sky scenes with navy prompt panels) intentionally keep their own look.
- Residual crawler noise: 18 visits flag the verified-correct Hebrew+expression string above. Contrast is skipped over gradients/images, so text on gradient scene backgrounds was reviewed by eye only.
- The full Playwright suite was not run as one command here (its config builds four bundles in parallel and timed out at 180s); the primary specs (`primaryQa`, `primaryScoreboard`) were run against the primary preview and pass.
- Fonts: tests ran with the system fallback stack of the machine, so exact glyph widths differ from a machine with the final font.

## Screenshots (session scratchpad, not committed)

`/private/tmp/claude-501/s/737998264711/scratchpad/design/qa-d/shots/` (names `<route>-<viewport>-<lang>.png`, e.g. `grade_3-360x740-he.png`; `before-*` are pre-fix, `flow-*` and `before2-flow-*`/`final-flow-*` are the child flow).

## Screen inventory

See `screen-inventory.md` (statuses updated with "D (QA)").

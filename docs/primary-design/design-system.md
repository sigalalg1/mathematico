# חשבוניקס design system (primary band)

Everything lives in `src/styles/primary-theme.css` (+ `primary-topics.css`, imported from it; QA fixes in `primary-polish.css`; the **colorful notebook layer** in `src/styles/primary-colorful.css`, loaded last) and the components in `src/components/primary/`. All rules are scoped under `[data-band='primary']` (`<html data-band="primary">` is set only by a `VITE_BAND=primary` build). The full app and the middle band load none of it: `main.tsx` imports the theme only when `import.meta.env.VITE_BAND === 'primary'`, so it is dead code elsewhere.

## Approach

The existing shell already reads colour, radius, shadow and type from CSS variables (`src/index.css`). The theme **redefines those variables** (dark shell -> warm cream "notebook paper", mint primary -> teal primary) so every existing screen inherits the new look, and then restyles the shared base components (buttons, cards, header, inputs, tags, progress) and adds reusable `cx-*` blocks. Per-page CSS is not duplicated.

## Tokens

Palette of the owner's "colorful notebook" prototype (v2). The `--cx-purple*` variable names are **legacy**: the grade stylesheets reference them, so they kept their names when the palette moved from purple to teal. Read `--cx-purple` as "action colour".

| Token | Value | Use |
| --- | --- | --- |
| `--cx-cream` (`--bg`) | `#fbf8f1` | page background (paper) |
| `--cx-ink` (`--text-h`) | `#233b39` | headings, strong text |
| `--cx-ink-soft` (`--text`) | `#2f4845` | body text |
| `--muted` | `#566b66` | secondary text (>= 4.9:1 on cream, white and the tints). The prototype's `#61746f` is slightly lighter and drops under 4.5:1 on the mint tint, so it was darkened |
| `--cx-purple` (`--primary`) | `#39736e` | primary actions, links, tabs, progress (the prototype's `--action`) |
| `--cx-purple-dark` | `#255d58` | flat CTA shadow, pressed, link text |
| `--cx-teal` | `#4f8580` | top borders, illustrations |
| `--cx-purple-soft` / `--cx-purple-line` | `#e8f1ec` / `#c7dad4` | soft fills, borders |
| `--cx-orange` / `-dark` / `-ink` / `-soft` / `-line` | `#f4ab60` / `#d98e46` / `#89501f` / `#fff0df` / `#edc8a0` | accent buttons (dark text on it), peach notes and chips, text on peach |
| `--cx-lime` / `-dark` / `-soft` / `-line` | `#b8d736` / `#586a1a` / `#f0f5d9` / `#d4df9a` | selected chips, current tab, record badges, continue strip |
| `--cx-yellow`, `--cx-sky-soft`, `--cx-sky-line` | `#e8c65b`, `#e8f2f5`, `#bed7de` | multiplication tone, time tone |
| surfaces / borders | `#fff`, `#d5e4de`, `#c7dad4` | cards, hairlines |
| radii | 12 / 16 / 22 / 30 px; buttons 14px | `--radius-sm/md/lg/xl` |
| shadows | green-ink-tinted soft; CTA uses a flat 4px "3D" offset (`--cx-shadow-cta`) | `--shadow-sm/md/lg` |
| focus ring | white gap + 3px teal (`--cx-focus`) | every `:focus-visible` |
| type | `--sans` / `--cx-display`: Rubik (self-hosted via `@fontsource/rubik`, weights 400-900), then Heebo, system; hero `clamp(40px, 7.4vw, 76px)`, page title `clamp(30px, 5vw, 46px)` weight 800-900. The prototype's embedded "Notebook Hebrew" font is intentionally NOT used | |
| touch target | 44px minimum (`--tap`), 48px buttons | |

### Subject tones (`primary-colorful.css`)

`data-subject="numbers|fractions|geometry|multiply|time|data"` on any element sets four variables for everything inside it: `--tone-bg` (tint), `--tone-line` (border), `--tone-ink` (text/accent, always >= 4.5:1 on its tint and on white) and `--tone-bright` (the coloured edge). Without the attribute the neutral teal "numbers" set applies, so an unknown topic is never unstyled.

| Tone | tint / ink / bright |
| --- | --- |
| numbers (default) | `#e8f1ec` / `#39736e` / `#78a69d` |
| fractions | `#fff0df` / `#89501f` / `#f4ab60` |
| geometry | `#f0f5d9` / `#586a1a` / `#b8d736` |
| multiply | `#fff3ce` / `#786019` / `#e8c65b` |
| time | `#e8f2f5` / `#3e6a79` / `#8eb8c4` |
| data | `#fbeae1` / `#905b40` / `#e7a47d` |

Mapping from our real topics (all grades) is `src/topicsPicker/subjectTone.ts`: `subjectToneForTopic(topicId)` reads the topic id by keyword (first match wins: fractions/decimals/percent, then multiplication/division/times/tables/remainder/factors/powers, then geometry/angles/shapes/area/coordinates, then time/measures/money, then data/graphs/average, else numbers), and `subjectToneForActivity(activityId)` looks the activity's topic up in the picker catalog. Where it is applied: topic cards and the picker side panel (`PrimaryTopicsPage`), exam composer groups, selected items, the running exam and the summary rows (`ExamComposer`/`ExamRun`/`ExamSummary`), and every training practice page (`TrainingActivityScreen` passes `subject` to `PageLayout`, only in a primary build, so the other bands' DOM is unchanged). A new topic needs no edit unless its id matches none of the keywords and should not be teal; then add a keyword to the matching rule.

Feedback never relies on colour alone: success/error keep their icons/text in the existing feedback components; the theme only changes their hues (AA contrast on light).

## Reusable pieces

- Buttons: `.btn-primary` (teal, flat 3D offset), `.btn-secondary` (teal outline); orange button for the exam entry and start (`.cx-route-card-orange` action, `#exam-panel .cxt-start`), lime button for "next" in a running exam, `.btn-ghost`, `.btn-link`, `.btn-danger`.
- Cards: `.card` (+ `card-tile`/`card-row`), `.surface`, `.cx-card`, `.cx-grade-tile`, Grade 4 topic cards. Home route cards: teal / orange / lime top border (`cx-route-card-<tone>`). Topic cards, side panel and exam groups take their tint from `data-subject`.
- Tags: `.cx-tag` (+ `-lime`, `-orange`), `.context-pill`, `.card-status-badge`.
- Progress: `.cx-progress` (`<span>` fill) and the training/exam progress bars: an orange-to-lime gradient fill on a pale-lime track. `.progress-ring`.
- Stats: `.scb-stat` / `.tr-stat` alternate teal, orange and lime top borders and tints.
- Notebook details: a warm glow and two fixed patches of grid paper behind the page (`body::before/::after`, scoped to the primary root, fixed so they never add horizontal scroll); a patch of grid fading into the question card (`.tr-question::before`); a peach highlighter under the page title (`.page-title.is-underlined`).
- Header: logo on the start edge, back-link pill, nav pills; the current tab (`aria-current`) is lime-tinted with a lime bar (not a filled pill).
- Fields: inputs/selects/textarea with 2px teal-line border and the focus ring.
- `.cx-underline` (lime underline on an emphasised word).
- Components: `Mascot` / `MascotHero` (`pose`: `cheer`, `flag`, `happy`), `CheshbonixLogo` / `CheshbonixMark` (see Logo), icon set in `PrimaryIcons.tsx`.

## Logo

`CheshbonixLogo` renders the prototype's brand: an inline SVG mark (tilted teal `#39736E` plus sign and a lime `#B8D736` swoosh, `viewBox 0 0 66 54`) next to live text in Rubik 800 with `letter-spacing: -0.049em` (the prototype's -1.7px at 35px). The span `.cx-logo-lockup` is the single image for assistive technology (`role="img"`, `aria-label` = the band name: `חשבוניקס` / `Cheshbonix`); mark and text are decorative inside it. English uses the same mark with the live text "Cheshbonix". `.cx-logo-lockup` keeps the heights of the old wordmark image (sm 34px, md 44px, lg 84px; 30/36/64px under 560px wide), set through `--cx-logo-h`; the text scales from it.

Assets (`public/brand/primary/`): `cheshbonix-mark.svg` (the mark alone, for other uses) and `cheshbonix-favicon.svg` (the mark on a cream rounded tile). `build/bandPwa.ts` links the favicon SVG in the primary build's `<head>`, so the tab shows the new mark. The older PNGs (`cheshbonix-wordmark.png`, `cheshbonix-mark.png`) are no longer referenced by the app and can be removed. The PWA/home-screen PNG icons (`mathletica-icon-192/512.png`, `apple-touch-icon.png`) are **unchanged** (old artwork): they could not be regenerated well without installing an SVG rasteriser, so they still need to be exported from `cheshbonix-favicon.svg`.

## Known exceptions

- Self-contained dark game scenes (`.mb-scene`, `.ps-stadium`, `.basketball-shell .tr-play`) get the original dark variables restored locally; their backdrops stay dark by design (practice screens stay focused).
- Geometry canvases (`.geo4-canvas`) map the pastel-on-dark tokens to saturated inks on a white board.
- Pastel activity-card backgrounds keep their pastels (they carry dark ink).
- Existing topic icons are emoji/glyphs from current data and are unchanged.
- Legal copy (`legal.*`) still says "Mathletica": the operator wording is the owner's/lawyer's decision.

## Naming

`bandConfig.ts`: he `חשבוניקס`, en `Cheshbonix` (transliteration, owner may change in that one file). The PWA manifest name/short name, `<title>`, and install label use it. `src/i18n/rebrand.ts` rewrites "מתלטיקה"/"Mathletica" in every UI string (except `legal`) at load, in a primary build only.

## Not taken from the prototype

- The tennis-court hero scene and its scribbles: the app's home has no such scene (it has the three route cards with illustrations), so none was added.
- The embedded base64 "Notebook Hebrew" font (Rubik stays), the prototype's demo profiles/markup/JS.
- `.muted` text darkened slightly for contrast (see tokens).

## What the owner must supply

- Fonts: install a self-hostable rounded Hebrew font, e.g. `npm i @fontsource/rubik` (Rubik has Hebrew and is rounded; or `@fontsource/heebo`), import weights 500/700/800/900 in `main.tsx` for the primary build. Until then the stack falls back to system Hebrew fonts (looks fine but is not rounded on every OS). Not installed in phase A because `node_modules` is shared between worktrees.
- Logo: done (see Logo). Still to supply: PNG exports of the mark for the PWA/home-screen icons.
- Mascot: final illustration to replace `Mascot.tsx` / `MascotHero` (placeholder: original orange rounded-square SVG with teal shoes, drawn in code). Extra poses for phase B/C: celebrating (summary), encouraging/try again, thinking, sleeping (empty state).
- PWA icons: `public/brand/primary/mathletica-icon-192.png`, `-512.png` and `apple-touch-icon.png` are still the old artwork (tab icon is the new SVG).
- Manifest colours: primary `themeColor`/`backgroundColor` are now the cream `#FBF7F0` in `bandConfig.ts`; now the new paper `#FBF8F1`; confirm when the final palette is signed off.

## Fox brand (round 3)

- **Logo:** the fox head (headband, plus sign) plus live Rubik text, `CheshbonixLogo` / `CheshbonixMark`. The same drawing
  is `public/brand/primary/cheshbonix-mark.svg` and `cheshbonix-favicon.svg` (tab icon). The prototype's outlined
  wordmark is kept as `cheshbonix-fox-logo-outlined.svg` (for print or sharing; the app uses live text so it follows the
  UI language).
- **PWA icons:** `mathletica-icon-192.png`, `mathletica-icon-512.png`, `apple-touch-icon.png` in `public/brand/primary/`
  are the fox head on the cream background (regenerated with the repo's Playwright Chromium, padding 13%).
- **Mascot:** `Mascot` / `MascotHero` render `public/brand/primary/cheshbonix-fox.png`, the prototype's refined fox with
  the stray speckle pixels removed (small isolated components and off-palette fringe pixels dropped, cropped, 640px
  wide). The home court scene embeds the same image. There is one pose; the `pose` prop is kept for existing call sites.
- **No purple:** the pastel "lavender" token, balloon shooter art and the fractions guide are teal inside the primary band.
- **Window fit:** home, single-exercise screens, account and profile use height-aware sizing (`clamp()` with `vh`,
  compact top bar under `max-height: 800px`, and `useFitToWindow`, a CSS `zoom` of at most 45% reduction, for custom
  grade scenes). Lists (topics, exam composer, results) and legal text scroll.

## Fox header v2 (round 4)

- **Header mark:** the prototype's updated header uses the bold fox-head PNG instead of the earlier inline SVG. The app
  shows `public/brand/primary/cheshbonix-fox-head.png` (192px, transparent, speckle-free) at 62px next to live text
  (48px on phones), via `CheshbonixMark`. The lockup keeps its row height (the mark overflows with negative margins), so
  the header does not grow.
- **Favicon and PWA icons:** all made from the owner's "Cheshbonix fox math favicon.png" (cleaned: isolated speckle
  components removed, cropped square). `cheshbonix-favicon-32.png` is the tab icon (`rel="icon"`, linked by
  `build/bandPwa.ts`, also served by the dev server), `cheshbonix-favicon-192.png`, `mathletica-icon-192/512.png` and
  `apple-touch-icon.png` (head on the cream background, 10% padding). No SVG favicon: tracing the bitmap was not
  feasible, so the earlier SVG mark and favicon files were removed.
- **Mascot:** `cheshbonix-fox.png` is the updated full-body tennis fox (bold orange, dark-teal headband and shirt with white
  plus signs, lime waistband and soles), cleaned and cropped to 640px wide. UI tokens keep the softer `--cx-orange`
  (#f4ab60) and teal (#39736e), as the updated prototype does; the mascot and head icon are the only vivid-orange pieces.

## Calm round (round 5)

The owner asked for quiet: (1) no scrolling on the home and single-exercise screens, (2) straight, clean lines, (3) minimalism everywhere. `src/styles/primary-calm.css` is loaded last and only removes noise from the earlier layers; structure stays.

- **One line family.** 1px `#dbe1db` borders, 10-16px radii (home route card 20px). No box shadows, no coloured top or side borders, no tilted badges, no gradients, no paper grid or glows (`body::before/::after` are off).
- **One colour family.** The six warm subject tones (`--tone-*`) all resolve to the pale sage set (`#eff4ec` fill, `#cbd9cf` line, teal ink, `#6d9790` selected ring); a subject is told by icon and name. Orange survives only on the trophy icon, the exam start button and the fox; lime only on the check button and the fox belt. Stat numbers share one ink.
- **Buttons.** 46px, radius 11px, no shadow and no press offset. Primary teal; every other button is a quiet outline (`#c7d7d1`, transparent).
- **Header.** Brand, three text tabs (home, practice by topic, exam; the active one has a 2px teal underline), English as a text link, a trophy link with its label "ההישגים שלי" (icon only on phones) and the profile chip. The achievements tab is gone; `trophy-link` and `user-chip` keep their test ids.
- **Home.** Greeting line (only with a nickname), one heading "במה מתאמנים היום?", one large tinted route card (practice by topic, with the tennis fox) and two white secondary cards (my practice, exam preparation). The tennis court scene (`CourtScene`) is no longer rendered on the home screen. The closing line (profile, achievements, parents, legal links) stays as a muted footer row. Height-aware: the card body text is dropped at 700px and 620px window height so the page never scrolls.
- **No-scroll rule.** Unchanged mechanism: the home is a 100dvh column, game pages, /account, /profile and /reset-password use `useFitToWindow`. Still scrolling by design: grade topic listings (e.g. geometry), legal text, and every page on a phone.
- **Topics, exam composer, exam summary, achievements (round 5b).** On desktop and tablet the shell is exactly one window tall (`:has(.cxt-calm)`, `:has(.cxe-summary)`, `:has(.scb-stats)`) and the lists scroll inside their own regions; phones keep normal page scroll. Topic tabs in the composer and result tabs in the summary are `.cxe-tab` buttons.
- **Not copied from the prototype.** Pagination of the topic and exam lists (the prototype pages three rows at a time): the lists here use their own scroll region instead; the prototype's footer line.

## Calm orange (round 6)

The calm prototype keeps a little orange, and `primary-calm.css` restores exactly that amount: the exercise card's 4px top border, the peach tag above the question, the peach "not learned yet" (skip) button in the exam run (the primary app has no hint button), the marker under page titles, the second stat card (3px orange top, peach tint, brown number), the selected chip in the options panel, the dialog's top border, plus the trophy and the exam start button. Everything else stays sage; no new orange was added.

# חשבוניקס design system (primary band)

Everything lives in `src/styles/primary-theme.css` (+ `primary-topics.css`, imported from it; later QA fixes in `primary-polish.css`, loaded last) and the components in `src/components/primary/`. All rules are scoped under `[data-band='primary']` (`<html data-band="primary">` is set only by a `VITE_BAND=primary` build). The full app and the middle band load none of it: `main.tsx` imports the theme only when `import.meta.env.VITE_BAND === 'primary'`, so it is dead code elsewhere.

## Approach

The existing shell already reads colour, radius, shadow and type from CSS variables (`src/index.css`). The theme **redefines those variables** (dark shell -> warm cream shell, mint primary -> purple primary) so every existing screen inherits the new look, and then restyles the shared base components (buttons, cards, header, inputs, tags, progress) and adds reusable `cx-*` blocks. Per-page CSS is not duplicated.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--cx-cream` (`--bg`) | `#fbf7f0` | page background |
| `--cx-ink` (`--text-h`) | `#1b1a3d` | headings, strong text |
| `--cx-ink-soft` (`--text`) | `#3a3a63` | body text |
| `--muted` | `#5d5b80` | secondary text (>= 5:1 on cream) |
| `--cx-purple` (`--primary`) | `#5b3fd6` | primary actions, links, progress |
| `--cx-purple-dark` | `#4529b8` | CTA shadow, pressed, link text |
| `--cx-purple-soft` / `--cx-purple-line` | `#ece7ff` / `#cfc4f5` | tags, soft fills, borders |
| `--cx-orange` | `#f47b20` | mascot, secondary accent |
| `--cx-lime` | `#a6d41c` | underline, dot, "beginning" progress |
| `--cx-yellow` | `#ffc928` | sparks, bolt |
| surfaces / borders | `#fff`, `#e6dff2`, `#cfc4f5` | cards, hairlines |
| radii | 12 / 16 / 22 / 30 px | `--radius-sm/md/lg/xl` |
| shadows | purple-tinted soft; CTA uses a flat "3D" offset (`--cx-shadow-cta`) | `--shadow-sm/md/lg` |
| focus ring | white gap + 3px purple (`--cx-focus`) | every `:focus-visible` |
| type | `--sans` / `--cx-display`: Rubik, Heebo, Assistant, Noto Sans Hebrew, system; hero `clamp(40px, 7.4vw, 76px)`, page title `clamp(30px, 5vw, 46px)` weight 800-900 | |
| touch target | 44px minimum (`--tap`), 48px buttons | |

Feedback never relies on colour alone: success/error keep their icons/text in the existing feedback components; the theme only changes their hues (AA contrast on light).

## Reusable pieces

- Buttons: `.btn-primary` (purple, flat 3D offset), `.btn-secondary` (purple outline), `.btn-ghost`, `.btn-link`, `.btn-danger`.
- Cards: `.card` (+ `card-tile`/`card-row`), `.surface`, `.cx-card`, `.cx-grade-tile`, Grade 4 topic cards.
- Tags: `.cx-tag` (+ `-lime`, `-orange`), `.context-pill`, `.card-status-badge`.
- Progress: `.cx-progress` (`<span>` fill, `-lime` variant), `.progress-ring`.
- Header: logo on the start edge, back-link pill, nav pills with active state (`aria-current`).
- Fields: inputs/selects/textarea with 2px purple-line border and the focus ring.
- `.cx-underline` (lime underline on an emphasised word).
- Components: `Mascot` / `MascotHero` (`pose`: `cheer`, `flag`, `happy`), `CheshbonixLogo` / `CheshbonixMark`, icon set in `PrimaryIcons.tsx`.

## Known exceptions

- Self-contained dark game scenes (`.mb-scene`, `.ps-stadium`, `.basketball-shell .tr-play`) get the original dark variables restored locally; their backdrops stay dark by design (practice screens stay focused).
- Geometry canvases (`.geo4-canvas`) map the pastel-on-dark tokens to saturated inks on a white board.
- Pastel activity-card backgrounds keep their pastels (they carry dark ink).
- Existing topic icons are emoji/glyphs from current data and are unchanged.
- Legal copy (`legal.*`) still says "Mathletica": the operator wording is the owner's/lawyer's decision.

## Naming

`bandConfig.ts`: he `חשבוניקס`, en `Cheshbonix` (transliteration, owner may change in that one file). The PWA manifest name/short name, `<title>`, and install label use it. `src/i18n/rebrand.ts` rewrites "מתלטיקה"/"Mathletica" in every UI string (except `legal`) at load, in a primary build only.

## What the owner must supply

- Fonts: install a self-hostable rounded Hebrew font, e.g. `npm i @fontsource/rubik` (Rubik has Hebrew and is rounded; or `@fontsource/heebo`), import weights 500/700/800/900 in `main.tsx` for the primary build. Until then the stack falls back to system Hebrew fonts (looks fine but is not rounded on every OS). Not installed in phase A because `node_modules` is shared between worktrees.
- Logo: final wordmark + mark SVG to replace `CheshbonixLogo.tsx` (placeholder: live text + purple plus + lime swoosh).
- Mascot: final illustration to replace `Mascot.tsx` / `MascotHero` (placeholder: original orange rounded-square SVG with purple shoes, drawn in code). Extra poses for phase B/C: celebrating (summary), encouraging/try again, thinking, sleeping (empty state).
- PWA icons: `public/brand/primary/*` (192, 512, apple-touch, SVG) are still the old recolours.
- Manifest colours: primary `themeColor`/`backgroundColor` are now the cream `#FBF7F0` in `bandConfig.ts`; confirm when the final palette is signed off.

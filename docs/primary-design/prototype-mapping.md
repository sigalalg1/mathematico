# חשבוניקס: owner prototype -> app mapping

Reference: the owner's clickable prototype (`cheshbonix/index.html`) and the Hebrew implementation brief (`cheshbonix-prototype-implementation-prompt.md`, "סדר המימוש"). The prototype is the reference for **structure and look**. Its sample topics, sample questions, demo profiles (נועה / איתי), localStorage store and simple scoring are illustration only and are NOT copied: content, answer checking, tracking and accounts come from the real app.

This file is maintained per part. Part 1 = shared components, navigation, home screen, profile page.

## Owner decisions (binding)

1. **No child profiles and no child switcher.** The signed-in user is also the practitioner (a guest = this device). The brief's "active child" and "separate data between children" items are out of scope. Documented future gap: if child profiles are ever added, every store (`activityTracker`, `trainingTracker`, profile settings, saved exam lists) needs a learner id.
2. **User profile page `/profile`** (primary band only) with one real field now, a nickname. Extensible through a typed field list (see below).
3. **"האימון שלי" has no adaptive engine.** It will be presented honestly as an intro practice mode in a later part. Until its route works it is shown as a disabled "בקרוב" card/tab, never a link. Same for "מתכוננים למבחן".

## Routing: welcome vs home

| Route | Screen | Who sees it |
| --- | --- | --- |
| `/` | Welcome (`PrimaryWelcomePage`), unchanged | First screen for visitors, install start URL (manifest `start_url` stays `/`) |
| `/home` | **New in-app home hub** (`PrimaryHomePage`): greeting, three entry cards, continue/invite strip, progress link | Everyone after "מתחילים להתאמן" |
| `/start` | Grade selection (unchanged) | "נושא מסוים" card and the "תרגול לפי נושא" tab |
| `/profile` | **New** profile page | User chip, greeting link |
| `/account` | Email, password, delete account (unchanged, separate from the profile) | "כניסה להורים", profile page link |
| `/activity` | Scoreboard "ההתקדמות שלי" (unchanged) | Home foot link, profile page link |

Decision: the welcome page stays the entry for visitors (it carries the brand pitch, the parents entry and the sign-up link, and the e2e/QA work is built on it). Its main path "מתחילים להתאמן" now goes to `/home` instead of straight to `/start`, so the three-way choice is the first real decision. "בית" in the nav and the back links on `/start` and `/profile` go to `/home`. The brand logo in the page header still links to `/` (welcome). Behaviour change: welcome -> start used to be one click, it is now welcome -> home -> start.

## Screen mapping

| Prototype screen | App route / component | Status |
| --- | --- | --- |
| Header: brand, nav (בית, תרגול לפי נושא, הכנה למבחן, האימון שלי), profile chip | `PageLayout` + `PrimaryHeaderNav` + `PrimaryUserChip` (`src/components/primary/PrimaryHeaderNav.tsx`) | Part 1 done. Exam and personal tabs are disabled "בקרוב". The chip is a user/profile link (no child switch). "ההתקדמות שלי" moved from the tab bar to the home foot link and profile page. |
| Home (3 route cards, continue strip, "ההישגים שלי" link) | `/home`, `PrimaryHomePage` | Part 1 done. Continue strip only with a real last session (`useLastSession`); otherwise the inviting message. Link is "ההתקדמות שלי" (real data only, no invented achievements). Exam and personal cards disabled "בקרוב". |
| Profile modal "מי מתאמנים היום?" | `/profile`, `PrimaryProfilePage` | Replaced by owner decision 1/2: a profile page with a nickname, not a child switcher. |
| Topic picker (filter bar, topic grid, side panel with sub-topics and count) | `/start` (grade tiles) -> `/grade/:id` topics | Later part (Part 2). Shared pieces exist now: `FilterBar`, `FilterPills`, `SearchField`, `SidePanel`, `SegmentedControl` and `.cx-workspace`. Today the flow is grade first, then topic. |
| Exam composer | none | Later part (Part 3). Needs a catalog-wide selection model, per-topic question allocation, deferred feedback, saved list. |
| "האימון שלי" intro screen | none | Later part (Part 4), honest intro mode only. No adaptive engine exists. |
| Shared practice screen (progress bar, hint, "עוד לא למדתי", stop and return) | Existing per-activity screens | Later part. Gap: no "עוד לא למדתי" option, no common practice shell. |
| Summary (per-topic) | Existing per-activity results | Later part. Gap: no per-topic summary across a mixed session. |
| Achievements ("ההישגים שלי") | `/activity` scoreboard | Existing basic scoreboard (phase C). Gap: no achievements, mastery or "עוד לא בדקנו מספיק" model. |

## Shared components (Part 1)

Files: `src/components/primary/proto/*` (TSX) and `src/styles/primary-prototype.css` (all rules under `[data-band='primary']`, loaded only by the primary build). Reused by later parts.

| Component | Prototype piece |
| --- | --- |
| `RouteCard` | `.route-card` (art panel, title, copy, action; `soon` renders a disabled block, not a link) |
| `PageHeading` | `.page-heading` (eyebrow, title with lime underline, subtitle) |
| `FilterBar`, `FilterPills`, `SearchField` | `.filterbar`, `.pill`, `.search` |
| `SidePanel`, `Panel`, `.cx-workspace` | `.panel`, `.side`, `.workspace` |
| `SegmentedControl` | `.segmented` |
| `ContinueCard` | `.continue` |
| `PageLayout` props `eyebrow`, `titleUnderline` | prototype home heading in the existing page shell |

Touch targets are at least 44px, focus ring comes from the existing primary theme, numbers inside segmented controls and counters are isolated LTR.

## Profile settings

`src/profile/profileSettings.ts` holds `ProfileSettings` (now `{ nickname }`), `PROFILE_FIELDS` (the list the screen renders from: label, hint, placeholder and privacy keys, max length, sanitizer), guest storage (`localStorage` key `mathematico-guest-profile`) and signed-in storage (`supabase.auth.updateUser({ data: { profile_settings } })` into `user_metadata`; no table, no migration). `useProfileSettings()` is the hook. Adding a field = a key in `ProfileSettings`, a default, a `PROFILE_FIELDS` entry and copy; do not add fields nothing uses.

Nickname rules: trimmed, whitespace collapsed, control and bidi-control characters and `<` `>` removed, at most 20 characters; always rendered as text by React. Privacy: see `docs/privacy-todo.md` section 4.

## Gaps and risks (not built, not faked)

- Child profiles and per-child data separation (owner decision: out of scope).
- Adaptive "האימון שלי" (no engine; intro mode only, Part 4).
- Exam composer, saved topic lists, deferred feedback (Part 3).
- "עוד לא למדתי" option and a shared practice shell (later part).
- Per-topic summary after a mixed session (later part).
- Achievements, mastery confidence ("עוד לא בדקנו מספיק").
- Remembering the last topic choices (needs the Part 2 picker).
- A guest nickname lives only on that device; on signing in, the account's own nickname is used (no merge).

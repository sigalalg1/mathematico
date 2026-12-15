# חשבוניקס: owner prototype -> app mapping

Reference: the owner's clickable prototype (`cheshbonix/index.html`) and the Hebrew implementation brief (`cheshbonix-prototype-implementation-prompt.md`, "סדר המימוש"). The prototype is the reference for **structure and look**. Its sample topics, sample questions, demo profiles (נועה / איתי), localStorage store and simple scoring are illustration only and are NOT copied: content, answer checking, tracking and accounts come from the real app.

This file is maintained per part. Part 1 = shared components, navigation, home screen, profile page. Part 2 = practice by topic (`/topics`).

## Owner decisions (binding)

1. **No child profiles and no child switcher.** The signed-in user is also the practitioner (a guest = this device). The brief's "active child" and "separate data between children" items are out of scope. Documented future gap: if child profiles are ever added, every store (`activityTracker`, `trainingTracker`, profile settings, saved exam lists) needs a learner id.
2. **User profile page `/profile`** (primary band only) with one real field now, a nickname. Extensible through a typed field list (see below).
3. **"האימון שלי" has no adaptive engine.** It will be presented honestly as an intro practice mode in a later part. Until its route works it is shown as a disabled "בקרוב" card/tab, never a link. Same for "מתכוננים למבחן".

## Routing: welcome vs home

| Route | Screen | Who sees it |
| --- | --- | --- |
| `/` | Welcome (`PrimaryWelcomePage`), unchanged | First screen for visitors, install start URL (manifest `start_url` stays `/`) |
| `/home` | **New in-app home hub** (`PrimaryHomePage`): greeting, three entry cards, continue/invite strip, progress link | Everyone after "מתחילים להתאמן" |
| `/topics` | **New in Part 2**: practice by topic picker (`PrimaryTopicsPage`) | "נושא מסוים" card, the "תרגול לפי נושא" tab |
| `/start` | Grade selection (unchanged, still routable; no longer linked from the home card or the tab) | Welcome "מתחילים להתאמן" flow, deep links, e2e |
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
| Topic picker (filter bar, topic grid, side panel with sub-topics and count) | `/topics`, `PrimaryTopicsPage` (`src/pages/primary/PrimaryTopicsPage.tsx`, logic in `src/topicsPicker/`) | Part 2 done. Real catalog, real engines. See "Practice by topic (Part 2)" below. `/start` and `/grade/:id` stay as the older grade-first path. |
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

## Practice by topic (Part 2)

Route: **`/topics`** (primary band only). "נושא מסוים" on `/home` and the "תרגול לפי נושא" tab link here (the tab is also active on `/start` and `/grade/*`). `/start`, `/grade/:id` and every activity route are unchanged, so existing deep links and e2e keep working.

### Topic -> activity mapping (the one decision)

The prototype's "sub-topic" is a real, playable **activity** inside a topic. `src/topicsPicker/catalog.ts` is the single place that builds it, from the real catalog only (`getTopicsForGrade`, `TOPIC_GAMES`, the training registry):

- A topic that lists its activities (`TOPIC_GAMES[topic.id]`): every game that is enabled and has a route, **except lessons** (routes ending `/learn` or `/lesson`; a lesson is not practice and has no question count).
- A topic with no listing (its route is itself the practice): one activity, the topic itself. Three Grade 1 units (A04-A07) have a topic page that is not the practice screen, so the catalog names their practice route (A05 -> `/grade/1/add-subtract-to-20/practice`).
- Hidden, disabled and activity-less topics are never shown. A grade is enabled only when it has at least one picker topic (Grades 5 and 6 are shown as disabled pills: no content yet). Nothing is hard-coded per grade.

### Question count and start

- Count options are the activity's real `capabilities.questionCounts` (training registry). Default 10 where allowed, else the activity's own `defaultQuestionCount`. Activities that are not on the training engine (grade 3 geometry, decimals, penalty shootout, monkey balloon shooter, fractions challenge) set their own length, so the screen says so and shows no count control.
- **Start** is a normal link. Training-engine activities: `<route>?count=N&start=1` (the same query contract that "beat this record" links already use; `TrainingActivityScreen` reads it, so the existing session, timing, tracking and results run unchanged). Others: the plain route.
- **"הגדרות נוספות"** (training-engine activities only): `<route>?count=N`, i.e. the existing setup screen with the count preselected (difficulty, challenge mode). Difficulty is not duplicated on the picker.
- Behaviour change: none in existing flows; `count` / `start` were already supported. The picker only builds links.

### Search and filter

Single-select grade pills (א׳-ו׳, disabled when the grade has no content) and a search box. Search is per selected grade, normalises whitespace, case, Hebrew points and quote marks (`src/topicsPicker/search.ts`), requires every word, and matches the topic name or any activity name (a hit on an activity name preselects that activity). It uses the translated names, so it works in the English UI too. Empty result: message plus "ניקוי החיפוש".

### Last choices

Grade, topic, activity and count are stored in `localStorage` under `mathematico-topic-picker:<user id | guest>` (per signed-in user, per device for a guest; no child profiles). Every field is validated against the live catalog before use, so a removed topic or an invalid count just falls back. With nothing stored, the grade of the last real session is used, else the first grade with content. No topic is preselected by default (the start button is disabled until one is chosen).

### Licensing

Not bypassed and not re-implemented. Activity lists show the existing `LockBadge` for activities the current plan cannot open (`useLockedActivity(path)`, the same call `Card` uses). A locked activity stays selectable, a short note says it is part of the full version, and **start** still links to its route, where the existing `LicensedRoutes` gate shows the existing lock screen. With licensing off (the default) nothing is locked. Difficulty locks stay inside the existing setup screen.

### Accessibility and layout

Grade pills and topic cards are toggle buttons with `aria-pressed`; activities are a native radio group in a `fieldset`/`legend`; count is a labelled button group; the result count is a polite live region. Targets are at least 44px. Under 861px the side panel becomes a section below the cards; picking a topic scrolls it into view so the start button is not lost. Styles: `src/styles/primary-topics-picker.css` (all under `[data-band='primary']`); copy: `primaryTopicsPicker.json` (he/en, same keys).

### Part 2 gaps

- "להכנה למבחן" is a disabled "בקרוב" note (the composer is Part 3).
- No cross-grade search (search stays inside the selected grade).
- Activities that set their own length cannot take a count from the picker.
- Lessons are not offered here (they stay on the grade/topic pages).
- No picker-level difficulty control (by decision; use "הגדרות נוספות").

## Gaps and risks (not built, not faked)

- Child profiles and per-child data separation (owner decision: out of scope).
- Adaptive "האימון שלי" (no engine; intro mode only, Part 4).
- Exam composer, saved topic lists, deferred feedback (Part 3).
- "עוד לא למדתי" option and a shared practice shell (later part).
- Per-topic summary after a mixed session (later part).
- Achievements, mastery confidence ("עוד לא בדקנו מספיק").
- A guest nickname lives only on that device; on signing in, the account's own nickname is used (no merge).

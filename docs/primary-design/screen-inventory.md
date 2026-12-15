# חשבוניקס: primary screen inventory

Scope: every screen a learner or parent reaches in the primary app (`VITE_BAND=primary`, grades 1-6). Status: **A** = done in phase A, **B** = planned phase B, **C** = planned phase C, **gap** = missing capability (documented, not faked).

"Themed" means the screen inherits the new look through the shared tokens and base components in `src/styles/primary-theme.css` (see `design-system.md`), without a bespoke layout.

## Entry paths and what actually exists

| Capability | State |
| --- | --- |
| "מתחילים להתאמן" (pick grade, then topic, then practise) | Implemented. Welcome -> `/start` -> `/grade/:id` -> topic -> activity. |
| "מה כבר יודעים?" (skills check, then practice that matches) | **Not implemented.** There is no cross-topic skills check. (Only per-unit diagnostics exist, e.g. Grade 4 decimals "בדיקת אבחון" and the mock exam.) The welcome card is shown disabled with a "בקרוב" tag and is not a link. |
| Child profiles / child selector | **Not implemented.** There is one learner per device or per Supabase account. No child switcher exists, so the ref-2 header child selector is not drawn. |
| Parent area | Only `/account` (sign in / sign up / forgot password / sign out / delete account). "כניסה להורים" opens it. No parent dashboard, no per-child reports. |
| Progress and history data | `/activity` (history page): per-activity personal-best "record cards" and a recent-sessions list, from local storage or Supabase. No per-topic mastery model, no streaks, no milestones/badges. |
| Achievements ("הישגים") | **No achievements system exists.** The ref-2 screen needs: weekly-days counter, per-topic mastery bars with confidence tags, milestone badges. None of that data exists. Phase B/C must not invent them (see "Achievements plan" below). |

## Routes and screens

| # | Screen / route | Notes | Status |
| --- | --- | --- | --- |
| 1 | Welcome `/` (`HomePage` -> `PrimaryWelcomePage`) | New screen matching ref-1; both paths; parents entry; features row; create-family link; language switch; install action; legal links; "continue" link only if real history exists. | **A** |
| 2 | Grade selection `/start` (`PrimaryStartPage`) | New. Lists only grades with content (currently grades 2, 3, 4 in the primary band). | **A** |
| 3 | Topic selection `/grade/:gradeId` (`GradePage`) | Same component, restyled: Grade 4 illustrated cards (`Grade4TopicCards`) and row cards for other grades. Dark neon look replaced. | **A** |
| 4 | Other-app notice `/grade/7..` (`OtherAppPage`/`BandNotFound`) | Shown for grades of the middle band. Themed by shared tokens. | **A** (themed) |
| 5 | Header / navigation (`PageLayout`, `HeaderNav`, `BrandHomeLink`, `LanguageSwitcher`, `InstallAppAction`) | Logo on the start edge, pill nav with active state (NavLink), back link pill. No "האימון שלי / ההישגים שלי / הנושאים שלי" tabs and no child selector yet because their targets do not exist. | **A**; tabs **B (done)**: "הנושאים שלי" (/start, active inside any grade/topic), "ההתקדמות שלי" (/activity), account. "ההישגים שלי" and the child selector remain gaps (no data/targets). |
| 6 | Sign in / sign up / forgot password `/account` | Themed (tabs, inputs, buttons). `?mode=signUp` opens the sign-up tab. Layout not redesigned. | **A** (themed), bespoke layout **B (done)**: welcome card with mascot + form card, consent checkbox kept and restyled |
| 7 | Reset password `/reset-password` | Themed only. | **A** (themed), layout **B (done)** (same shell, kind `reset`) |
| 8 | Account (signed in) + delete-account dialog (inline confirm step) | Themed only. | **A** (themed), **B (done)**: signed-in panel and delete confirm restyled (no welcome card there) |
| 9 | Activity history `/activity` (`ActivityPage`) | Primary build: basic scoreboard (time in timed challenges, accuracy, days/exercises/sessions, per-activity accuracy bars, empty state with mascot); history list and records kept. See `scoreboard.md`. No mastery/badges. | **A** (themed), **C (done, basic)**: scoreboard |
| 10 | Privacy `/privacy`, Terms `/terms` | Themed by tokens. Copy still names "Mathletica" (legal wording is the owner's call, see design-system.md). | **A** (themed) |
| 11 | Grade 2 `/grade/2/arithmetic-fluency` and 4 activity pages (`/:activityId`): setup, play, feedback, results (`TrainingSetupScreen`, `TrainingPlayScreen`, `TrainingResultsScreen`) | Setup cards, progress bar, answer chips, results inherit tokens. Game scenes (balloons, basketball court, penalty stadium) keep their own dark scene and get legacy dark variables so text stays readable. | **A** (themed); **B (done)**: setup cards with check badges, progress bar, question card, answer tiles, icon+text feedback, results with mascot. Not drawn (do not exist in the engine): pause button, hints. |
| 12 | Grade 3 geometry `/grade/3/geometry-angles-triangles` + `/:activityId` | Themed. Not individually reviewed. | **A** (themed); **B (reviewed)**; **D (QA)**: 102 routes x 6 viewports x he/en crawled, clean; Grade 3/4 pastel tiles calmed to white cards (`primary-polish.css`) |
| 13 | Grade 4 units: simple fractions, fractions part 1 (+activity), division with remainder, multiplication hub + tables + basketball + monkey balloon, penalty shootout | Themed. Scenes keep dark backdrops. Not individually reviewed in phase A. | **A** (themed); **B (reviewed)**; **D (QA)**: 102 routes x 6 viewports x he/en crawled, clean; Grade 3/4 pastel tiles calmed to white cards (`primary-polish.css`) |
| 14 | Grade 4 geometry hub `/grade/4/geometry` and 16 units, each with a lesson (`/learn`) and practice | Themed; geometry canvases remapped to saturated inks so lines stay visible on cream. Not every unit page was visually checked. | **A** (themed); **B (reviewed)**; **D (QA)**: 102 routes x 6 viewports x he/en crawled, clean; Grade 3/4 pastel tiles calmed to white cards (`primary-polish.css`) |
| 15 | Grade 4 decimals `/grade/4/decimal-place-value` (+ 8 skill pages, diagnostic, mock exam) | Themed. Hub uses emoji icons from existing data (not changed; no content changes in this task). | **A** (themed); **B (reviewed)**; **D (QA)**: 102 routes x 6 viewports x he/en crawled, clean; Grade 3/4 pastel tiles calmed to white cards (`primary-polish.css`) |
| 16 | Lessons / explanations ("הסברים ושיעורים") | Exist only as Grade 4 geometry `/learn` pages and the decimal diagnostic; themed. | **A** (themed) |
| 17 | Session summary ("סיכום אימון") | `TrainingResultsScreen`: personal-best compare, accuracy, pace. Themed. No mascot/"every session is a step" variant yet. | **B (done)** |
| 18 | Skills check and its results | **gap**: does not exist. | gap |
| 19 | Adaptive practice / recommendations ("האימון הבא שלי") | **gap**: no recommendation engine. A "continue from last session" link exists on the welcome screen (real data only). | gap |
| 20 | Achievements / progress by topic / milestones | **gap**: no data model. Plan below. | gap (design **C**) |
| 21 | Child selection / child profile management | **gap**: does not exist. | gap |
| 22 | Parent area beyond account | **gap**: does not exist. | gap |
| 23 | Loading (`RouteFallback`), empty states, errors | `RouteFallback` themed by tokens (plain text "טוען…"). Empty states on `/activity` and in record cards exist. Account errors/messages exist. No dedicated error boundary page. | **A** (themed); **B**: loading state restyled (bouncing dots + friendly text); error/empty unchanged; polish **C** |
| 24 | Dev environment banner, install prompt/instructions, language switcher | Themed. Install label is rebranded ("התקנת חשבוניקס"). | **A** |

## Achievements plan (for phase B/C)

Only real data may be shown. Available today per learner: completed sessions with date, correct/total, pace (`getActivityHistory`, training records). Derivable honestly: sessions completed, exercises answered, active days in the last 7 days. Not derivable honestly from a few exercises: topic mastery or "feels confident" tags. Before any mastery bar ships, a documented calculation (minimum attempts, recency, accuracy window) must be agreed with the owner. Milestone badges: do not add a new achievement system in the design task; show only milestones that follow directly from existing data (e.g. "first session completed"), and the empty "welcoming" state otherwise.

## Phase B behaviour changes (copy/markup only, primary band only)

- `TrainingResultsScreen`, `TrainingPlayScreen`, `TrainingSetupScreen`, `HeaderNav`, `RouteFallback`, `AccountPage`, `ResetPasswordPage` branch on `getActiveBand() === 'primary'` for friendlier copy (new `primaryPractice` fragments), the results mascot, the "my topics" tab and the account welcome card. Answer checking, scoring, timing, records, routes and auth logic are untouched.
- `.tr-feedback` gets a `data-outcome` attribute (all bands, invisible) so the primary theme can draw the icon next to the text.
- Not drawn because they do not exist: pause button, hints, child selector, achievements tab. Grade 3 and some Grade 4 hubs keep their pastel gradient tiles (kept by design in phase A).

## Phase D (QA) status

All routes in the table above were crawled (102 routes, 6 viewports 360-1920, he and en) and the child flow was walked with real clicks. Rows 1-17, 23, 24 are **D (QA) done**: the header is now a stacked two-row layout with labelled tabs up to 860px (row 5), Grade 3/4 activity tiles are calm white cards (rows 3, 12-15), touch targets, contrast and clipping findings are fixed. Rows 18-22 stay **gap** (not implemented, not faked). Details, counts and remaining gaps: `qa-report.md`. New stylesheet: `src/styles/primary-polish.css`.

## Prototype adaptation, Part 1

New routes `/home` (in-app hub) and `/profile` (nickname), and a prototype-aligned header (בית, תרגול לפי נושא, disabled "בקרוב" tabs for exam prep and "האימון שלי", profile chip) replace the earlier "הנושאים שלי / ההתקדמות שלי / account" tabs. See `prototype-mapping.md`.

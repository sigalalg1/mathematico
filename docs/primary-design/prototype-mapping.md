# חשבוניקס: owner prototype -> app mapping

Reference: the owner's clickable prototype (`cheshbonix/index.html`) and the Hebrew implementation brief (`cheshbonix-prototype-implementation-prompt.md`, "סדר המימוש"). The prototype is the reference for **structure and look**. Its sample topics, sample questions, demo profiles (נועה / איתי), localStorage store and simple scoring are illustration only and are NOT copied: content, answer checking, tracking and accounts come from the real app.

This file is maintained per part. Part 1 = shared components, navigation, home screen, profile page. Part 2 = practice by topic (`/topics`). Part 3 = test prep (`/exam`): composer, mixed exam session, per-topic summary.

## Colorful notebook v2 (visual language)

The owner's second prototype ("colorful notebook") changed the look without changing structure or behaviour. What was ported, and where (details in `design-system.md`):

| Prototype (`COLORFUL_NOTEBOOK_V2`) | App |
| --- | --- |
| teal `#39736E` action, cream `#FBF8F1` paper, ink `#233B39`, orange `#F4AB60`, lime `#B8D736`, peach / lime-soft / sky tints | redefined tokens in `primary-theme.css` (the old purple palette is gone; `--cx-purple*` names are legacy) |
| warm glow + grid patches on `body` | `primary-colorful.css` (`body::before/::after`, fixed) |
| `.home-card` teal / orange / lime tops, orange action on card 2 | `.cx-route-card-teal/-orange/-lime` (`RouteCard` tone `teal` replaces `purple`); illustrations recoloured to teal |
| `data-subject` / `data-group` tones | `data-subject` (`numbers`, `fractions`, `geometry`, `multiply`, `time`, `data`) from `src/topicsPicker/subjectTone.ts`; on topic cards, picker side panel, exam groups / selected items / run / summary rows, and training practice pages |
| `.topic-card`, `.selection-detail`, `.group`, `.selected-topic` tints | `.cxt-card`, `.cx-side`, `.cxe-group`, `.cxe-selected-item` |
| `.chip.selected` lime, `.settings-inline .chip.selected` peach | `.cx-pill.is-selected`, `.cx-segmented button.is-selected` |
| `.header-nav button.current` lime bar | `.header-nav-link[aria-current='page']` |
| `.exam-summary` orange card and orange start button | `#exam-panel` (warm tone, orange `.cxt-start`) |
| `.notebook-panel` grid patch fading into the card, tinted top border | `.tr-question` of the standard practice card (custom scenes keep their own art) |
| `.question-tag` tinted | `.tr-prompt` |
| gradient progress bar | `.tr-progress-fill`, `.cx-progress` |
| `.summary-stats .stat` teal / orange / lime | `.scb-stat`, `.tr-stat` |
| `.resume-strip` lime-soft, `.modal` orange top | `.cx-continue-card`, `.cxe-dialog` |
| brand SVG mark + live text | `CheshbonixLogo` (see "Logo" in `design-system.md`), new `cheshbonix-mark.svg` / `cheshbonix-favicon.svg` |

Not ported: the tennis-court hero scene (the app's home has none), the prototype's `.quiet-button`, `.defaults-note`, hint-pill and session-nav badge (no matching element in the app), and the embedded Notebook Hebrew font (Rubik is kept). Behaviour, routes, copy and tests are unchanged.

## Owner decisions (binding)

1. **No child profiles and no child switcher.** The signed-in user is also the practitioner (a guest = this device). The brief's "active child" and "separate data between children" items are out of scope. Documented future gap: if child profiles are ever added, every store (`activityTracker`, `trainingTracker`, profile settings, saved exam lists) needs a learner id.
2. **User profile page `/profile`** (primary band only) with one real field now, a nickname. Extensible through a typed field list (see below).
3. **"האימון שלי" has no adaptive engine.** It will be presented honestly as an intro practice mode in a later part. Until its route works it is shown as a disabled "בקרוב" card/tab, never a link. "מתכוננים למבחן" became real in Part 3 (`/exam`).

## Routing: welcome vs home

| Route | Screen | Who sees it |
| --- | --- | --- |
| `/` | Welcome (`PrimaryWelcomePage`), unchanged | First screen for visitors, install start URL (manifest `start_url` stays `/`) |
| `/home` | **New in-app home hub** (`PrimaryHomePage`): greeting, three entry cards, continue/invite strip, progress link | Everyone after "מתחילים להתאמן" |
| `/exam` | **New in Part 3**: test prep (`PrimaryExamPage`) | "מתכוננים למבחן" card, the "הכנה למבחן" tab, the "להכנה למבחן" link on `/topics` |
| `/topics` | **New in Part 2**: practice by topic picker (`PrimaryTopicsPage`) | "נושא מסוים" card, the "תרגול לפי נושא" tab |
| `/start` | Grade selection (unchanged, still routable; no longer linked from the home card or the tab) | Welcome "מתחילים להתאמן" flow, deep links, e2e |
| `/profile` | **New** profile page | User chip, greeting link |
| `/account` | Email, password, delete account (unchanged, separate from the profile) | "כניסה להורים", profile page link |
| `/activity` | Scoreboard "ההתקדמות שלי" (unchanged) | Home foot link, profile page link |

Decision: the welcome page stays the entry for visitors (it carries the brand pitch, the parents entry and the sign-up link, and the e2e/QA work is built on it). Its main path "מתחילים להתאמן" now goes to `/home` instead of straight to `/start`, so the three-way choice is the first real decision. "בית" in the nav and the back links on `/start` and `/profile` go to `/home`. The brand logo in the page header still links to `/` (welcome). Behaviour change: welcome -> start used to be one click, it is now welcome -> home -> start.

## Screen mapping

| Prototype screen | App route / component | Status |
| --- | --- | --- |
| Header: brand, nav (בית, תרגול לפי נושא, הכנה למבחן, האימון שלי), profile chip | `PageLayout` + `PrimaryHeaderNav` + `PrimaryUserChip` (`src/components/primary/PrimaryHeaderNav.tsx`) | Part 1 done; the exam tab is a real link since Part 3, the personal tab is a disabled "בקרוב". The chip is a user/profile link (no child switch). "ההתקדמות שלי" moved from the tab bar to the home foot link and profile page. |
| Home (3 route cards, continue strip, "ההישגים שלי" link) | `/home`, `PrimaryHomePage` | Part 1 done. Continue strip only with a real last session (`useLastSession`); otherwise the inviting message. Link is "ההתקדמות שלי" (real data only, no invented achievements). The exam card is a link since Part 3; the personal card stays disabled "בקרוב". |
| Profile modal "מי מתאמנים היום?" | `/profile`, `PrimaryProfilePage` | Replaced by owner decision 1/2: a profile page with a nickname, not a child switcher. |
| Topic picker (filter bar, topic grid, side panel with sub-topics and count) | `/topics`, `PrimaryTopicsPage` (`src/pages/primary/PrimaryTopicsPage.tsx`, logic in `src/topicsPicker/`) | Part 2 done. Real catalog, real engines. See "Practice by topic (Part 2)" below. `/start` and `/grade/:id` stay as the older grade-first path. |
| Exam composer | `/exam`, `PrimaryExamPage` + `src/pages/primary/exam/*`, logic in `src/exam/` | Part 3 done. See "Test prep (Part 3)" below. |
| "האימון שלי" intro screen | none | Later part (Part 4), honest intro mode only. No adaptive engine exists. |
| Shared practice screen (progress bar, hint, "עוד לא למדתי", stop and return) | Exam run (`ExamRun`) for the exam; existing per-activity screens for practice | Part 3: the exam has progress, skip ("עוד לא למדתי את זה"), stop-and-return with a confirm, deferred feedback. Gap: practice screens still have no skip or leave-confirm; no hints exist in the content (only post-answer explanations). |
| Summary (per-topic) | `ExamSummary` | Part 3 done for the exam (per activity, skipped apart, "עוד לא בדקנו מספיק"). Practice sessions keep their own results screen. |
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

- (Fixed in Part 3: "להכנה למבחן" is now a link to `/exam`.)
- No cross-grade search (search stays inside the selected grade).
- Activities that set their own length cannot take a count from the picker.
- Lessons are not offered here (they stay on the grade/topic pages).
- No picker-level difficulty control (by decision; use "הגדרות נוספות").

## Gaps and risks (not built, not faked)

- Child profiles and per-child data separation (owner decision: out of scope).
- Adaptive "האימון שלי" (no engine; intro mode only, Part 4).
- "עוד לא למדתי" and leave-confirm in the single-activity practice screens (only the exam has them).
- Achievements, mastery confidence ("עוד לא בדקנו מספיק").
- A guest nickname lives only on that device; on signing in, the account's own nickname is used (no merge).

## Test prep (Part 3)

Route **`/exam`** (primary band). Code: `src/exam/` (pure logic, tested), `src/pages/primary/PrimaryExamPage.tsx` and `src/pages/primary/exam/{ExamComposer,ExamRun,ExamSummary}.tsx`, `src/styles/primary-exam.css`, copy `primaryExam.json` (he/en, same keys).

### Mixed session: the technical decision

The training engine (`useTrainingSession`) runs **one activity per session**, but its question generators are independent of its screen: `activity.generateQuestions({difficultyId, count})` returns real questions, and checking is the question's own `grade()` (or the canonical answer). So the exam does not extend the engine. `buildExam` (`src/exam/examSession.ts`):

1. asks every selected activity for its share of questions through its own generator, at the activity's default difficulty (the first free level when the default is locked on the plan, the same fallback the activity screen uses);
2. interleaves them in a seeded random order (`seededRandom` + the shared `shuffle`; the exam keeps its seed);
3. grades each answer with the question's own checker.

Presentation: each activity page owns its question view, so the exam reuses the **same views** (`src/exam/examScenes.tsx`): Grade 1 scenes (`G1Scene`, `Grade1QuestionView`, `Grade1LateQuestionView`), fraction scenes (`FractionTrainingScene`), Grade 4 geometry (`Geo4QuestionView`) and the engine's plain layout (prompt + answer buttons, drawn by the exam). Only two existing exports were added (`G1Scene`, `FractionTrainingScene`: the `export` keyword, no logic change). The views are told `phase` and `lastAnswer`, which is how feedback is controlled: with **feedback at the end** they only ever get `phase: 'answering'` and no last answer, so no verdict, correct answer or explanation can render; with **instant feedback** they get `phase: 'feedback'` and the verdict exactly as on their own screen. There is no retry in an exam (first answer counts); the child moves on with a button in instant mode and automatically in deferred mode.

### Split (shown to the child before the start)

Equal share per selected activity: `floor(total / n)` each; the `total mod n` left-over questions go one each to activities picked by the seed. The composer says it in plain words ("N שאלות מכל פעילות... את X השאלות שנשארות מחלקים בהגרלה"). Every activity gets at least one question, so counts offered are 5 / 10 / 20 **only where total >= number of selected activities** (6 activities: 10 / 20; 11+: 20) and the composer explains the rule. At most 20 activities per exam (so a 20-question exam always fits).

### Which activities are offered, and which are excluded

Offered: every activity of the practice picker catalog (grades 1-4) that runs on the training engine and has a scene: Grade 1 (A01-A03, A04-A07, A08-A10 units), all Grade 2 modules (arithmetic fluency plus the a, b and measures modules: 45 of 45 picker activities), Grade 3 modules a, b, c (52 of 64; the other 12 are the geometry pages below), Grade 4 fractions part 1 (8 trainings), multiplication tables, basketball monkey, Grade 4 geometry (18 units).

Grade 2 and Grade 3 scenes are discovered by convention in `examScenes.tsx` (`import.meta.glob` over `src/grade{2,3}/*/`). A new module appears in the exam with no edit to the exam code if it has `registry.ts` exporting its activities in an array whose export name ends in `Activities` (each activity with `id` and `i18nPrefix`; prompt key is `<i18nPrefix>.prompt`), and `QuestionView.tsx` exporting its view as a function whose name ends in `QuestionView` (the one its activity page gives `TrainingActivityScreen`), and its activities are registered in the training registry and the picker catalog as usual. Grade 1 modules and other grades still list their ids in `examScenes.tsx`.

Excluded (23, grades 3 and 4 only), all with reason "own practice page / own game": they have no training generator and set their own length and flow, so a question cannot be drawn without their screen. Nothing is faked for them. Grade 3: meet-the-angle, angle-types, angle-hunter, build-an-angle, find-the-angles, meet-the-triangle, triangles-by-sides, triangles-by-angles, triangle-lab, who-am-i, rotation, geometry-challenge. Grade 4: fractions-challenge (own fixed round), monkeyBalloonShooter and penaltyShootout (games), and the 8 decimal activities (decimalPlaceValue, decimalDecomposition, decimalOrdering, decimalRounding, decimalArithmetic, decimalParity, decimalConstraints, decimalWordProblems; they run on their own decimal engine). The composer says in one line that games and activities with their own screen are not listed; they stay in practice by topic. `getExcludedActivities()` is the computed list and a test keeps offered + excluded = the whole picker catalog, and a second test requires every grade 1-4 picker activity with a training engine to have a scene or sit in an explicit documented exclusion list.

One presentation decision: the grade 2 fluency skills that normally play in the **balloon** scene use the plain layout in the exam, because the balloon scene animates the shot and reveals the right balloon by itself, which cannot be held back in a feedback-at-the-end exam. The questions and checking are the same.

### Skip, stop, hints

- "עוד לא למדתי את זה" is on every question: recorded as **skipped** (not wrong, not answered, no answer shown even in instant mode).
- "עצירה וחזרה" opens a confirm dialog (focus on "להמשיך במבדק", Escape = stay) saying the answers will not be saved. The browser's own `beforeunload` prompt guards closing the tab. Gap: leaving through the header tabs/logo does not ask (no data router, `useBlocker` is unavailable); the exam's own page header has no back link while it runs. An exam in progress is not restored after a reload.
- There are no hints: the content has explanations only after an answer, which instant mode shows and deferred mode never does.

### Summary

Per activity: "X מתוך Y נכונות" (answered only), skipped on its own chip, total line, skipped total line. An activity with fewer than **3** answered questions (`MIN_ANSWERED_FOR_SUMMARY`) shows "עוד לא בדקנו מספיק" with the threshold explained. "כדאי לתרגל עוד" only when at least 3 were answered and under 60% were right (explained on screen). No grade, no mastery claim. Buttons: another exam from the same list (new seed), edit the list, back home, and "לתרגל: <activity>" for weak activities and for activities where questions were skipped (starts the real practice with the default count; the existing lock screen applies).

### What is recorded

Existing per-activity API only, no schema change: when the summary opens, one session per activity with at least one **answered** question (`startGameSession` + `completeGameSession`: questions = answered, correct, wrong answers as mistakes). So `/activity` shows the answered questions truthfully per activity. Not recorded: the exam as a unit, its order, time, feedback mode, skipped questions, activities that were only skipped, abandoned exams. No training record (that store is for timed challenges). Side effect: each activity of an exam counts as one completed session in "אימונים שהשלמתי" and can mark that activity "completed" on its topic page, even with one question.

### Saved list

`localStorage` `mathematico-exam-list:<user id | guest>` holds activity ids, the chosen count and the feedback mode. On load every id is validated against the live exam catalog; stale ids are dropped and counted in a note, locked ones are not loaded. The page opens on the saved list when there is one. A browser that blocks storage gets "הרשימה לא נשמרה" instead of a false confirmation.

### Licensing

The existing rule is applied, not re-implemented: an activity the plan cannot open (`getActivityLicenseInfo` + `canOpenActivity`, the same call `useLockedActivity` makes) shows the existing `LockBadge`, its checkbox is disabled, a note explains it is part of the full version, and it cannot enter an exam or be loaded from a saved list. Difficulty locks are respected when generating (first free level). With licensing off nothing is locked.

### Part 3 gaps

- Pre-existing, found while testing: the Grade 1 ten-frame picture (`.g1-frame`) overflows the left edge on a 390px phone (also on its own practice page), so a phone page with such a question scrolls sideways a little.
- Leaving through the header does not confirm; no resume after reload.
- No per-question time, no "what to practise" beyond weak/skipped activities, no cross-session exam history.

## Colorful notebook v2, structural pass (round 2)

The first pass only re-skinned the old layout. This pass ports the prototype's structure. The primary band now has its
own page shell (`src/components/primary/PrimaryPageLayout.tsx`, used by `PageLayout` when `getActiveBand() === 'primary'`;
the full app and the middle band keep the old shell). Styles: `src/styles/primary-notebook.css`.

| Prototype | App |
| --- | --- |
| Compact header: logo (right), four text tabs, quiet profile button + English (left) | `cx-site-header`, `PrimaryHeaderNav` (בית / נושא מסוים / הכנה למבחן / ההישגים שלי -> `/home`, `/topics`, `/exam`, `/activity`); tabs hidden on home |
| Home: two-line heading, tennis-court scene, three equal cards, bottom line | `PrimaryHomePage`, `CourtScene` (prototype SVG as JSX), `HomeCard` x3 |
| Third card "האימון שלי" | `/exam?start=personal&grade=N`: five mixed questions from the exam engine (first free activity of each topic), feedback after each answer. Not adaptive; no new content |
| Top action bar (back link, title, summary line, options button, start button) | `PrimaryPageLayout` `actions`/`settings`; topics and exam composer pass them |
| Options panel (count, feedback timing) collapsed by default | `topics-options-toggle`, `exam-options-toggle` |
| Practice: meta row, gradient progress, notebook panel, badge row | `TrainingPlayScreen` (`tr-meta`, `tr-session-nav`) |
| Summary: flag, three coloured stat cards, per-topic rows | `ExamSummary` (`cxe-stats`, `cxe-results`) |

Known differences: no hint button or pause (no such engine), no preselected default topic on a first visit, topic cards
follow the app's topic list (not the prototype's six subject groups), the profile button says "הפרופיל שלי" (no child profiles),
the "ההישגים שלי" tab opens `/activity` until the results page lands.

Landing page: `/` and `/home` render the same `PrimaryHomePage` (the old welcome screen is no longer routed). On desktop
and tablet (>= 761px wide) the home is height-aware (`100dvh`, `clamp()` with `vh`, the court scene shrinks), so it needs
no page scroll from 650px of height. Practice screens use the same idea under `@media (max-height: 900px)`.

## Fox prototype (round 3)

Source: `cheshbonix-fox-brand-prototype`. Same structure as the colorful notebook v2 above; what changed is the brand:
the fox head logo and tab icon, the fox in the court scene and on the summary screen (120px, 72px on short windows),
and the fox on empty states, lessons and the sign-in screen (via `Mascot`). Where the prototype scrolls (home at laptop
heights, practice, account) the app does not: see "Window fit" in design-system.md. Honest differences: no hint button or
pause, no child profiles, the profile button reads "הפרופיל שלי".

## Updated fox header prototype (round 4)

Compared with the earlier fox prototype only the header brand changed (fox-head PNG at 62px, 48px on phones, instead of
the inline SVG) and the favicon (PNG). Everything else is identical to the earlier fox prototype and mapped above. The app
keeps the trophy button and the profile chip in the header tools, which the prototype does not have.

## Calm prototype (round 5): screen by screen

Source: `cheshbonix-calm-prototype.html`, diffed against `cheshbonix-updated-fox-header.html`.

| Screen | Calm prototype | App |
| --- | --- | --- |
| Header / nav | Three tabs, trophy with label, English text link, quiet profile pill | Same; the fourth tab (achievements) removed, trophy shows its label (icon only on phones) |
| Home | Greeting, "במה מתאמנים היום?", one large tinted card with the fox, two small cards | Same structure (`cx-calm-main`, `cx-calm-card`); court scene retired; card text hidden on short windows; the resume strip and the saved-list link are kept |
| Topics | Vertical category list plus a paged result panel | Same layout: the grade's real topics as a vertical list, the activities of the chosen topic in a wide panel, search and grade chips above. No paging: the activity panel and the topic list scroll inside their own regions; the page never scrolls on desktop or tablet |
| Exam composer | Subject tabs, paged checkbox list, "your selection" panel | Topic tabs (All plus the topics of the listed grades, built from the real catalogue), the checkbox list in its own scroll region, the selection panel beside it; no paging; page never scrolls on desktop or tablet |
| Exam run / practice | Narrow centred panel, 5px progress bar, orange top border kept | Narrow panel, 5px teal progress bar, flat question card (orange top border dropped, deliberately) |
| Summary | Heading with small fox, three plain stat cards, tabbed rows | Same: compact heading with the fox, three stat cards, two tabs (how each topic went / practise more), rows in their own scroll region; no page scroll |
| Achievements | Three stat cards and a paged history | Results page markup untouched (tokens and calm.css only): flat stat cards; the content region scrolls inside a fixed-height shell, no tabs or paging |
| Account / profile / auth | Not in the prototype | Same calm tokens; profile keeps the sound and vibration switches |
| 404 / empty states | Orange trophy empty state | There is no 404 screen in the primary build: unknown paths redirect to the home screen, and another app's grade (e.g. /grade/7) shows a short notice page. Empty states are plain bordered boxes, 14px radius |

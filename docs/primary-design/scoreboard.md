# Scoreboard (לוח תוצאות), primary band

> Extended by `results-page.md` (effort, streak, per-topic levels, parents section). The remarks below on "no streak, no per-topic grouping, per-activity bars" describe the earlier basic version.

Route `/activity`, primary build only (`import.meta.env.VITE_BAND === 'primary'` in `ActivityPage`). The full app and the middle band keep the original page. Owner decision: only plain, stored numbers. No mastery, confidence, badges or recommendations.

Code: `src/scoreboard/aggregate.ts` (pure, unit tested), `src/pages/primary/PrimaryScoreboard.tsx`, `src/styles/primary-scoreboard.css` (loaded from `main.tsx` in a primary build), copy in `locales/{he,en}/fragments/primaryScoreboard.json`. Tracking, storage and schema are unchanged.

## What is stored

| Store | Holds | Written by |
| --- | --- | --- |
| Activity log (`GameSession`, `mathematico-guest-activity` or Supabase) | per completed round: `gameId`, `completedAt`, `questionsCount`, `correctCount` | every game, **practice and challenge**, through `useGameSessionTracking` |
| Training results (`TrainingSessionResult`, `mathematico-training-results` or Supabase) | per **timed-challenge** session: `completedAt`, `totalDurationMs`, accuracy | only when mode is `challenge` (`TrainingActivityScreen`) |

Which data source is used is the same as the rest of the app: signed in -> Supabase (falls back to the device on failure), otherwise this device. One learner per device/account (there are no child profiles).

## Displayed numbers

Week = Sunday 00:00 local time to now (Israeli week), using local dates.

| Label | Meaning | Computation |
| --- | --- | --- |
| זמן אימון כולל | time spent in timed challenges, all time | sum of `totalDurationMs` of all stored training results (active time, excludes paused/hidden spans). Shown as "—" when no timed session exists |
| זמן אימון השבוע | same, this week | same sum, restricted to `completedAt` >= start of week |
| אחוז תשובות נכונות | share of correct answers over everything solved | sum(`correctCount`) / sum(`questionsCount`) over completed activity-log sessions, rounded. "—" when nothing was answered |
| ימים שהתאמנתי השבוע | number of different days with practice this week | distinct local calendar days of `completedAt` this week, from activity-log sessions and training results |
| תרגילים שפתרתי | exercises answered | sum(`questionsCount`) over completed sessions |
| אימונים שהשלמתי | sessions completed | count of completed sessions |
| האימון האחרון | most recent completed session | latest `completedAt`, with the activity name |
| Per-activity rows | accuracy per activity | per `gameId`: sum(correct) / sum(answered). The bar is exactly this percentage and is labelled "אחוז התשובות הנכונות"; the line under it shows "X נכונים מתוך Y". Sorted by exercises answered, most first. It is not mastery and does not say anything about skill level |

Empty state (no completed session at all): mascot, short welcome text, button to `/start`. When data exists: "ממשיכים להתאמן" opens the last played activity (if it still has a path), otherwise the topic picker. The existing records ("השיאים שלי") and recent-sessions list remain below on the same page; "לצפייה באימונים האחרונים" jumps to the list.

## Limitations (shown honestly in the UI where relevant)

- **Time exists only for timed challenges.** Regular practice sessions are tracked (answers, accuracy, sessions) but their duration is not stored, so they are not in the time figures. The page says so ("הזמן נמדד רק באתגרי זמן..."). The activity log has `startedAt`/`completedAt`, but that span includes idle time and abandoned tabs, so it is deliberately not used as practice time. Consequence: "זמן אימון" understates total practice, and shows "—" for a learner who never ran a timed challenge.
- Accuracy is the stored round result (`correctCount` / `questionsCount` at completion), nothing more.
- Per-activity rows exist only for activities that write to the activity log (all current games). Rounds never completed are not counted. Local storage keeps at most 200 activity sessions and 300 training results, so very old history may be gone on a guest device.
- A timed challenge appears in both stores: it is counted once in sessions/exercises/accuracy (activity log) and its duration comes from the training result. Time is never double counted.
- Decimal-unit activity ids are not in the shared `allGames` list; the scoreboard looks them up in `decimalPlaceValueGames` so names resolve.
- No streak, no per-topic (curriculum) grouping: there is no stored topic link on a session, only the activity id, so rows are per activity, not per topic.
- Child selector from ref-2 is not drawn (no child profiles exist).

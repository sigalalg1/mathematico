# Results page ("ההתקדמות שלי"), primary band

Route `/activity` (primary build). Extends the basic scoreboard (`scoreboard.md`) with effort and knowledge standing, for the learner (short child copy on top) and a parent (collapsible "להורים" section). Pure model: `src/scoreboard/results.ts` (unit tested, fixed `now`). UI: `src/pages/primary/PrimaryScoreboard.tsx`; topic mapping and practice links: `src/pages/primary/resultsCatalog.ts` (built from the same catalog as the topic picker, so every "לתרגל" link opens a real practice screen). Copy: `locales/{he,en}/fragments/primaryScoreboard.json` (key parity tested).

## Data used (nothing new is stored)

Activity log `GameSession` (`gameId`, `completedAt`, `questionsCount`, `correctCount`) and timed-challenge `TrainingSessionResult` (`completedAt`, `totalDurationMs`). Grade/topic come from `gameId` through the picker catalog. Records with an unreadable `completedAt`, or dated later than now (+5 min clock tolerance), are ignored everywhere. Sessions whose id is not in the catalog count in effort figures but not in any level (the page says how many).

## Effort

- Week strip: Sunday to Saturday of the current local week; a day is "practiced" if it has a completed session or a timed result. Each day has a text alternative ("יום ג׳: התאמנתי / לא התאמנתי / עוד לא הגיע"), a check mark for practiced days and a dashed ring for future days (no color-only meaning), today is outlined and labelled.
- Days this week, sessions, exercises answered: as in `scoreboard.md`.
- Streak: consecutive local days with practice ending today, or ending yesterday if today has none yet (so the streak is not "lost" in the morning).
- Time: only from timed challenges, labelled "זמן באתגרי זמן" with a note; "—" when none. Regular practice time is not stored, so it is never estimated.
- Weekly highlight (one kind sentence): streak >= 3 days; else >= 4 days this week; else >= 2 days; else 1 day; else an invitation, never a reproach.
- Overall "תשובות נכונות" always shows its sample ("מתוך N תרגילים").

## Knowledge standing

Per topic: take the topic's latest 5 sessions that have answers (`RESULTS_RULES.recentSessions`). Level needs >= 2 such sessions and >= 10 answered exercises; otherwise "עוד אין מספיק נתונים". Accuracy = correct / answered over those sessions.

| Accuracy | Level |
| --- | --- |
| >= 85% | מכיר היטב |
| 60% to 84% | בדרך |
| < 60% | מתחילים להכיר |

Level is shown as text plus a 3-step meter. A topic is "stale" after 30 days without practice.
Per grade: the same thresholds over the pooled recent samples of its topics that have a level (grade is "not enough data" if none does), plus "practiced X of Y topics, Z with enough data" (Y = playable topics in the catalog).
Strongest topics: up to 3 "strong" topics that are not stale, best accuracy first. Topics to revisit: up to 3 topics at "מתחילים להכיר", or stale ones with a level; each has a "לתרגל" button to the most recently practiced activity of the topic (started with the activity's default count). Copy is non-shaming ("כדאי לתרגל שוב", "אין בעיה").
The page explains the computation in a "איך זה מחושב?" disclosure. No adaptive claims: this is a description of stored sessions, not a test or grade.

## Parents section

Closed by default. A plain summary sentence (days and exercises this week, totals, count of topics per level among those with enough data), then a table: topic and grade, exercises (all time), accuracy in the latest sessions with its sample ("97% מתוך 30"), level, last practiced date; on phones each row becomes a stacked card. A limits paragraph states what is not measured.

## States

Empty (no sessions), loading (status line), error (calm panel with retry; `ActivityPage` now catches load failures instead of showing the empty state), one session ("not enough data", no level), malformed/future records ignored.

## Missing data and proposals

- **Last exam summary: not available.** `recordExamResults` writes ordinary per-activity sessions and no exam entity, so an exam cannot be told from practice. Proposal: an optional `examId`/`source: 'exam'` field on `GameSession` (or one `exam-results` record with date, question counts, per-topic right/wrong). Until then the page says exams count as regular sessions.
- **Practice time for untimed sessions** is not stored (start/end spans include idle time). Proposal: accumulate active time in the practice screen and store `activeMs` on `GameSession`.
- **Difficulty level / question content** are not on `GameSession`, so level ignores difficulty; proposal: store `difficultyId`.
- Guest devices keep only the latest 200 sessions, so old history and long streaks can disappear.
- A session has no topic id; topic is derived from `gameId` via the catalog, so retired ids are "unmapped".

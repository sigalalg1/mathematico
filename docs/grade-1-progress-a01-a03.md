# KAN-10, Grade 1 arithmetic, part A01-A03: progress

Branch: `feature/grade1-a01-a03` (from `origin/main`). PR: not opened (local commit only, nothing pushed).
Band: primary (Cheshbonix). Scope: A01, A02, A03 only; A04-A10 are on other branches.

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 1) |
| --- | --- | --- | --- | --- | --- | --- |
| A01 | Numbers to 10 | NONE | New topic `g1NumbersTo10` at `/grade/1/numbers-to-10` with five activities: match quantity and number (count the counters, or pick the group that has N), missing-number sequence (up, down, ends), number line (read a marker, tap a tick on 0..5), composing a number (whole = known + ?), compare (bigger/smaller by counters and numerals, then the signs < = >). Three levels each (to 5, to 10, 0..10 with typed answer). | `src/grade1/numbersTo10.ts`, `plans.ts`, `Visuals.tsx`; `src/grade1/__tests__/grade1Engines.test.ts`; e2e `e2e/grade1A01A03.spec.ts` | Counting-by-tapping each object is not a graded action (counters are drawn, not counted by tapping); no ordinal numbers; no audio read-out; Hebrew copy not teacher-reviewed. | Ready for review as a first version |
| A02 | Add and subtract to 10 | BASIC (only Grade 2 `facts-to-20`, basic level) | New topic `g1AddSubTo10` with a 5-step short lesson and six activities: meaning of the operations (pick the sum that fits a join/take-away picture), whole and parts (number bond plus counters), fact families (fill the gap, find the odd one out), draw and solve (counters; tapping a counter ticks it off as a scratch aid), number-line jumps (hops drawn from the same numbers), and a facts drill that reuses the Grade 2 `facts-to-20` generator through a Grade 1 configuration (within 5, within 10, missing-number form). | `src/grade1/addSubTo10.ts`, `lesson.ts`, `Grade1Pages.tsx`; tests for reuse range (`reuse of the Grade 2 facts-to-20 generator`) and lesson; e2e lesson test | Word problems (stories as text) belong to A07 and were not built; the lesson is static (no interactive manipulation); no negative result is ever produced (tested) | Ready for review as a first version |
| A03 | Basic facts | BASIC (same Grade 2 activity) | New topic `g1BasicFacts` with four activities: make 10 (ten-frame, missing addend, 10 minus), 0 and 1 (n+0, 0+n, n-0, n+1, n-1), doubles (sums to 20, near doubles, find the equal pair), thinking with 5 (5 and more, splitting a number into 5 and more, bridging through 5). | `src/grade1/basicFacts.ts`; engine tests for edges (0 and 10 only at the hard level, near double = double + 1, bridge sums within 10) | Doubles beyond 10 appear only as sums of doubles (to 20); "5 as a helper" is shown on a ten-frame only (no number-line variant); no timed fluency record (practice only, by design) | Ready for review as a first version |

## Design and architecture

- One pure engine per topic (`numbersTo10.ts`, `addSubTo10.ts`, `basicFacts.ts`) over a shared vocabulary (`common.ts`). Every question carries a `task` payload; `deriveAnswer(payload)` recomputes the answer from that data alone, and `plans.ts` computes what is drawn (counters, ten-frames, number-line hops) from the same payload. Tests assert `deriveAnswer(payload) === question.answer` and that counters drawn equal the answer for all fifteen activities, all levels and five fixed seeds, so a picture and its answer cannot disagree.
- The sessions run on the shared training engine (`TrainingActivityScreen`) with a custom question scene (`Grade1Pages.tsx`, `Visuals.tsx`), as the Grade 4 fractions activities do. Setup, progress, feedback beat and results screens are the shared ones, untouched.
- Randomness: each session builds a `seededRandom` from a fresh seed (`sessionRandom`); engines only see the seeded source; the shuffle is the seeded `utils/shuffle`. No `sort(() => random() - 0.5)`.
- Answers: choice buttons (numerals, groups of counters, equations, signs), a number pad (0..10 or 0..20 for doubles), or tapping a tick on a 0..5 number line. Checking goes through one function (`checkAnswer`) that accepts stray zeros/spaces and a hyphen for the minus sign.
- Styling: one new file `src/grade1/grade1.css`, every rule under `[data-band='primary']`, only existing tokens; the Mascot changes pose with the answer; correct/wrong are shown with an icon and words as well as colour.
- Copy: new fragment `grade1.a01a03.json` in `he` and `en` (identical keys, checked by test), no hard-coded Hebrew.

## Decisions made (no questions were asked)

1. Three topics (one per ID) rather than one, so each ID has its own list page, tile set and fragment; the grade page lists all three.
2. Practice only: personal challenge and speed records are switched off (`supportsChallenge: false`) because a timed record is not appropriate for six-year-olds. Default length 5 questions (options 5, 10, 20).
3. Levels are named by the shared `basic / intermediate / hard`; their meaning is per activity (see the `difficulty` copy), e.g. A02 first level stays within 5.
4. Number-line tapping is limited to a 0..5 line, so every tick is a 44px touch target on a 390px phone; the 0..10 line is read-only and answered with buttons.
5. The Grade 2 `facts-to-20` generator is imported (not edited): its basic band is re-ranged to within 5 / within 10 by redrawing from the seeded source; the Grade 1 distractors are built by `numberOptions` inside 0..max instead of the Grade 2 distractor rules.
6. Hard level asks for typed numbers through a pad, so a child cannot just pick the odd one out of four.
7. A02 lesson is five static pictures (join, take away, whole and parts, fact family, number line) built from the same payloads and drawing code as the practice.
8. Existing tests whose premise changed with Grade 1 getting content were updated minimally: `grades.test.ts` (Grade 1 no longer empty, Grade 5 is the example), `routes.smoke.test.tsx` (the "grade with no content" redirect now uses `/grade/5`), `brandShell.test.tsx` (the home call to action now opens `/grade/1`, the first grade with content).

## Tests and gates (see the final report for numbers)

- Unit: `src/grade1/__tests__/grade1Engines.test.ts` (70 tests: seeds, level ranges, boundaries, equivalent and wrong answers, drawing = answer, Grade 2 reuse, lesson).
- Component/route: `src/grade1/__tests__/grade1Pages.test.tsx` (29 tests: registry, copy keys he/en parity, topic pages, lesson, a five-question practice for each of the 15 activities, no timed challenge, English render).
- e2e: `e2e/grade1A01A03.spec.ts` (primary server): Grade 1 on `/start`, the lesson, a full practice per activity (first pick, read the right answer from the feedback line after a miss, retry, summary), and a 390x844 check per activity for no sideways scroll and answer buttons of at least 44px.
- Screenshots: 390x844 and 1280x800 of every activity, the topic pages, the lesson and a wrong-answer state, against a `VITE_BAND=primary` build, under the session scratchpad `g1a/shots/` (not committed).

## Not verified

- No teacher review of the Hebrew copy; no screen-reader pass; no real touch-device test (touch sizes are measured in Chromium).
- Middle and default (no band) e2e servers were not run here (only the primary server was started).
- Shared registry files touched: `src/data/games.ts`, `src/data/topics.ts`, `src/training/registry.ts`, `src/training/recordLink.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/GradePage.tsx` (motif map). All edits are additive spreads/imports of `src/grade1/activities.ts`.

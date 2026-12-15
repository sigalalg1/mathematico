# Grade 5 progress, decimals and percent (books 14 and 15 of "Shvilim Plus", grade 5)

Branch: `feature/grade5-decimals` (from `origin/main`). Local commits only: no push, no PR.
Module: `src/grade5/decimals/` (engines, pictures, question view, lessons, registry, routes, CSS), copy in `src/i18n/locales/{he,en}/fragments/grade5Dec.*.json`, tests in `src/grade5/decimals/__tests__/`, e2e in `e2e/grade5Decimals.spec.ts`.
Another branch (`feature/grade5-fractions`) builds the Grade 5 fractions topics in parallel; this module touches shared files only with additive one-liners (listed at the end).

Sources: the owner's textbooks "Shvilim Plus" 14 and 15 (PDFs, scanned). The book's questions and illustrations are **not** copied; every question is generated and written from scratch in the same spirit. Printed page = PDF page - 1 in both books.

## What was read (scope verification)

| Book / pages | Pages actually viewed | Content seen |
| --- | --- | --- |
| Book 14, ch. "Decimal numbers part A", printed pp. 127-211 | 127 (contents), 128 (opening), 129-130, 135-136, 152-153, 171-172, 187-188, 200-201, 206-207 | A tenths intro (place-value table, x10 relations, quarters/tenths grids, number to fraction), B add/subtract tenths with grids, C hundredths (grid, table, fraction, mixed number), D add/subtract hundredths (missing addend, height stories), E thousandths (table, grid, fraction to decimal, number line with thousandths, sequences with steps 0.1, 0.01, 0.001) |
| Book 14, printed pp. 212-226 | 216-217 | "Shuv hashuv - boxes": cubes and volume and a cut-out sheet. **Not decimals**: skipped. |
| Book 15, ch. "Decimal numbers part B", printed pp. 59-96 | 59 (contents), 60, 71-72, 74-75, 78-79, 83-84 | A (fractions and decimals; only p. 60 seen), B rounding (to whole, to tenth, with number line), C add/subtract in a column (1.46 + 0.39, 3.09 + 1.01, missing digits, subtraction such as 5.7 - 0.34, a shopping receipt) |
| Book 15, printed pp. 93-96 | contents only | "Negative numbers": out of scope for this module |
| Book 15, "Percent", printed pp. 97-112 | 97, 98, 99, 103, 104, 108, 109, 110 | opening (wall painting), 1% of a circle, percent = part of 100, jugs and percents, fraction/percent tables (also over 100%: 113%, 450%), fraction/decimal/percent cards (4/50, 0.08, 8%), percent of a race track, equal percents of different wholes, a survey with 40 students |

Pages that were **not** viewed (so the unit is marked "needs verification"): book 15 pp. 61-69 (the rest of chapter A: fractions whose denominator is not 10/100/1,000), pp. 76-77 and 80-82, 85-92 (the rest of rounding and column work), percent pp. 100-102, 105-107, 111-112.

## Units, activities and status

| Chapter (book, pages) | Topic and route | Activities (id) | Status | Scope |
| --- | --- | --- | --- | --- |
| Book 14 A, C, E (pp. 128-211): tenths, hundredths, thousandths; place value; number line; comparing; sequences | `grade5DecimalNumbers`, `/grade/5/decimal-numbers`. Lessons: `tenths-hundredths`, `on-the-line` | `g5DecRead`, `g5DecPlace`, `g5DecLine`, `g5DecCompare`, `g5DecSeq` | Ready for practice | verified against book 14 pp. 128-136, 171-172, 200-207. **Comparing** (`g5DecCompare`): the book's comparison pages were not viewed; the activity follows the number-line and sequence pages and the usual "0.5 against 0.45" idea: **needs verification** |
| Book 14 B, D (pp. 151-195) and book 15 C (pp. 77-92): add and subtract decimals, in the head and in a column; money and measures | `grade5DecimalAddSub`, `/grade/5/decimals-add-subtract`. Lesson: `line-up-the-points` | `g5DecAddSub`, `g5DecMissing`, `g5DecVertical`, `g5DecStory` | Ready for practice | verified against book 14 pp. 152-153, 187-188 and book 15 pp. 78-79, 83-84. Money stories follow the receipt on book 15 p. 83 in spirit; the shekel stories and the "change from 50 / 100" are product choices (**needs verification** for the hard level) |
| Book 15 A (pp. 60-69): fractions and decimals with other denominators | `grade5DecimalConvert`, `/grade/5/decimals-fractions-rounding` | `g5DecConvert` | Ready for practice | **needs verification**: only p. 60 and the equal-forms cards on p. 104 (4/50, 2/25, 5/20, 9/20) were seen. Denominators used: 2, 4, 5 (basic); 20, 25, 50 (intermediate); 8, 40, 125, 200, 250 (hard, product choice) |
| Book 15 B (pp. 70-76): rounding decimals | same topic. Lesson: `nearest` | `g5RoundWhole`, `g5RoundTenth` | Ready for practice | verified against book 15 pp. 71-72, 74-75 (to whole, to tenth, number line). The rounding of exactly-halfway numbers (go up) is the usual rule, not read in the book: **needs verification** |
| Book 15 "Percent" (pp. 97-112) | `grade5Percent`, `/grade/5/percent`. Lesson: `part-of-100` | `g5PercentMeaning`, `g5PercentConvert`, `g5PercentCommon`, `g5PercentOf` | Ready for practice | verified against pp. 97-99, 103-104, 108-110 (percent as part of 100, jugs, fraction/decimal/percent equivalence, over 100%, percent of a whole). "Percent of a quantity" at book level is built through the common fractions (50% a half, 25% a quarter, 10% a tenth) and 1%; the book's pages on it (pp. 105-107, 111-112) were not viewed: **needs verification** |

Decimals in money and in measures are inside `g5DecStory` (stories) and the add/subtract activities; the book's own measure pages were not separately viewed beyond the height stories (book 14 pp. 187-188) and the receipt (book 15 p. 83).

## Levels, ranges and answer forms (every activity: practice only, 5/10/20 questions, basic/intermediate/hard)

| Activity | basic | intermediate | hard | Answer |
| --- | --- | --- | --- | --- |
| `g5DecRead` | tenths: shaded columns to a decimal, a fraction with denominator 10 to a decimal | hundredths (grid of 100 squares), mixed numbers, decimal to fraction or mixed number | thousandths (grid with part-shaded squares), fraction and mixed number with denominator 1,000 | choice; typed at hard (not for decimal-to-fraction) |
| `g5DecPlace` | table with tenths or hundredths: value of a digit, expanded form, reading the table | adds "how many tenths / hundredths are in the number" | thousandths, "how many thousandths", x and / 10, 100, 1,000 with decimals | choice; typed at hard |
| `g5DecLine` | line of ten steps between two whole numbers (tenths): read, the middle, which point | between two tenths (hundredths) | between two hundredths (thousandths) | choice; typed at hard (not for "which point") |
| `g5DecCompare` | one decimal place: sign, largest, smallest | different numbers of places, equal numbers (0.3 and 0.30), order three numbers | thousandths and near numbers | choice |
| `g5DecSeq` | step 0.1 up | steps 0.1 and 0.01, up and down, across a whole number | adds step 0.001 and "what is the step" | choice; typed at hard |
| `g5DecAddSub` | tenths, results up to about 4, picture of the first number | hundredths, whole number with a decimal | up to about 300, mixed places, crossing a whole | choice; typed from intermediate |
| `g5DecMissing` | tenths | hundredths | mixed places and bigger numbers | choice; typed from intermediate |
| `g5DecVertical` | same places, **no regrouping** | regrouping (marks shown, no borrowing chain) | different numbers of places, whole number minus decimal, up to 3 whole digits, no marks | choice at basic, typed from intermediate |
| `g5DecStory` | tenths (m, kg, L) and money in whole and half shekels | hundredths, money with agorot | change from 20/50/100, two-step stories | choice at basic, typed from intermediate (unit shown) |
| `g5DecConvert` | halves, quarters, fifths | 20ths, 25ths, 50ths, mixed numbers, complete the numerator | 8ths, 40ths, 125ths, 200ths, 250ths | choice; typed from intermediate |
| `g5RoundWhole` | one decimal place, number line | two places, no line | three places, halves, typed | choice; typed at hard |
| `g5RoundTenth` | two places, number line | halves, no line | three places, typed | choice; typed at hard |
| `g5PercentMeaning` | 10%, 20% ... 90%, 25%, 75%, 100%, 1%, 5% on a hundred-square | any percent up to 99 | over 100% (two grids) | choice; typed at hard |
| `g5PercentConvert` | n/100 and percent | percent and decimal (0.3 = 30%, 0.05 = 5%) | over 100% (450% = 4.5) | choice; decimal typed at hard |
| `g5PercentCommon` | jug filled to a common percent; 1/2, 1/4, 3/4, 1/10 ... and percent | fifths and tenths | 20ths, 25ths, 50ths | choice; typed at hard |
| `g5PercentOf` | 50%, 10%, 25%, 100% of round numbers (stories and plain) | 20%, 75%, 5%, 30% ... of round numbers | any percent giving a whole number; "what percent is it" | choice at basic, typed from intermediate |

## Design decisions (product choices unless marked verified)

- **Exact arithmetic.** Every decimal is an integer number of thousandths (`dec.ts`); no floating point decides an answer. Typed answers accept a point or a comma, Arabic-Indic digits and a trailing percent sign, and are graded by value (0.5 and 0.50 are both right).
- **Fractions are drawn, never written with a slash.** `RichMath` turns `3/4` and `2 3/4` into stacked fractions (the existing `FractionNotation`, LTR-safe) in prompts, options and lessons; a test checks the copy has no "digit/digit" text.
- **Pictures come from the same data as the answer.** Hundred-square grids (tenths = columns, hundredths = squares, thousandths = tenths of a square), the place-value table, the number line (markers at their true place), the column calculation (points aligned; regrouping marks from the same column work that selects the questions) and the percent jug.
- **Shared engine screens.** All activities use `TrainingActivityScreen` (shared setup, session, results) with the own `Grade5QuestionView` (the same pattern as the Grade 3 view: `g1-*` classes and `grade1Late.css`); practice only, no timed challenge. No exam-composer wiring is done: the activities are registered in `TOPIC_GAMES` and the training registry, so the topic picker lists them and the coordinator can classify them for the exam composer later.
- **Rounding.** A number exactly halfway goes up (needs verification).
- **Grade 4 untouched.** Existing Grade 4 decimal place value, ordering and rounding are not edited; only small seeded helpers from `grade1Late/common.ts` are imported.
- **Out of scope here:** negative numbers (book 15 pp. 93-96), the boxes/volume review (book 14 pp. 212-226), and the other Grade 5 topics (fractions, whole-number operations, geometry): other branches.

## Skipped

- Book 14 pp. 212-226: not about decimals.
- A drag-and-drop "match the cards" activity (book 15 p. 104) and the survey/diagram reading (p. 110): the equivalence is practised in `g5PercentConvert` and `g5PercentCommon`; chart reading needs the data-handling topic.
- Typed fractions as answers: fraction answers are choices (stacked fractions), decimals and percents are typed.

## Tests

- `engines.test.ts`: every activity at every level: well-formed questions (distinct options, answer inside, graded by value, wrong options graded wrong), independent re-derivation of each engine's answer from its picture or expression, level shapes, regrouping marks, 60 seeds x 25 questions per engine without failure, variety.
- `dec.test.ts`: formatting, parsing, rounding, fractions. `registry.test.ts`: registration (topics, training registry, licensing, picker), he/en key parity and placeholders, every key a generated question uses, no hard-coded Hebrew, no slash fractions. `flow.test.tsx`: pictures, the grade list, a lesson, a choice question with a hint, a typed answer with a comma.
- `e2e/grade5Decimals.spec.ts` (primary build): a full practice of each of the 16 activities, the 5 lessons, a typed run, stacked fractions in options, and a 390px check (no sideways scroll, targets of at least 44px) on every level of every activity.

## Shared files touched (exact lines; one-line additive)

- `src/data/topics.ts`: `import { grade5DecTopicGames, grade5DecTopics } from '../grade5/decimals/registry';`, `  ...grade5DecTopics,` (in the topics list, after `...grade3ATopics,`), `  ...grade5DecTopicGames,` (in `TOPIC_GAMES`, after `...grade3ATopicGames,`).
- `src/training/registry.ts`: `import { grade5DecActivities } from '../grade5/decimals/registry';`, `  ...(grade5DecActivities as TrainingActivityDefinition<unknown>[]),`.
- `src/routes/primaryRoutes.tsx`: `import { grade5DecRoutes } from '../grade5/decimals/routes';`, `    ...grade5DecRoutes(),`.
- `src/pages/topicMotifs.tsx`: `import { grade5DecTopicMotifs } from '../grade5/decimals/registry';`, `  ...grade5DecTopicMotifs,`.
- Nothing else: Grade 5 appears on its own because `src/data/grades.ts` lists grade 5 in `KNOWN_GRADE_IDS` and enables a grade when it has a topic with an activity (`gradeHasContent`), and `grades.5` already exists in the translations. No hub or pill edit was needed. The fractions branch does the same with its own spread lines; the only possible textual conflicts are adjacent added lines in these four files.
- Three existing tests assumed that Grade 5 has no content and were made independent of Grade 5: `src/data/__tests__/grades.test.ts` (uses Grade 6 as the empty grade), `src/__tests__/routes.smoke.test.tsx` (`/grade/6` redirects home), `src/components/primary/__tests__/primaryTopics.test.tsx` (the Grade 5 pill is enabled, the Grade 6 pill stays disabled). The fractions branch will touch the same assertions: expect a trivial conflict, resolve by keeping the Grade 6 version.

## Gate results (this worktree)

`npx tsc -b`: clean. `npx eslint .`: clean. Full `npx vitest run`: all pass after the three test edits above. Builds: primary, licensing, middle and `npm run build` all succeed (the shared `node_modules` symlink of the main checkout lacks `@fontsource/rubik`, so this worktree links the `node_modules` of another complete worktree; this is an environment detail, not part of the commit). Full Playwright: see the final report of the branch.

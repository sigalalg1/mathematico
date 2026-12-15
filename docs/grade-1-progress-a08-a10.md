# Grade 1 progress: A08, A09, A10 (KAN-10, non-geometry arithmetic)

Branch: `feature/grade1-a08-a10` (from `origin/main`). PR number: not opened yet (local commits only).
Scope of this document: only A08, A09 and A10. A01-A07 are implemented in parallel on other branches.

Source: `docs/coverage/primary-coverage-audit.md` (status NONE for all three), `shvilim_topics_a_f.md` rows A08-A10 (status "not yet checked"), the KAN-10 task prompt.

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 1) |
| --- | --- | --- | --- | --- | --- | --- |
| A08 | Numbers to 100 | NONE | Four practice activities on one engine: number sequence (`g1Seq100`), tens and ones (`g1Group100`: count rods and cubes, split a number into tens and ones, count full tens), the hundred chart (`g1Chart100`: hidden number, one/ten more or less, 20-jumps on hard), comparison (`g1Compare100`: sign between two numbers, which group has more or fewer, largest or smallest). Three levels each. | `src/grade1Late/numbersTo100.ts`, visuals in `src/grade1Late/visuals/`, tests `src/grade1Late/__tests__/numbersTo100.test.ts` (21), e2e `e2e/grade1LateA08A10.spec.ts` | No ordering of a full list of numbers (sorting 4+ numbers); no number-line placement to 100 (the shared number line component is not reused yet); no "count objects in a picture" with free arrangement. Curriculum detail from the book pages was not available, so ranges are product choices (see below). | Ready for practice by a Grade 1 student: yes, for the skills listed. Not a complete diagnostic of numbers to 100. |
| A09 | Whole tens | NONE | Three activities on one engine: add whole tens (`g1TensAdd`), subtract whole tens (`g1TensSub`), missing number (`g1TensMissing`: `30 + ? = 80`, `? - 30 = 40`). Basic shows tens rods, hard asks the child to type the answer. | `src/grade1Late/wholeTens.ts`, tests `wholeTens.test.ts` (12), e2e (typed answer test) | Only whole tens (as the task requires); no add/subtract of tens and ones to 100. No word problems (A07 territory). | Ready for practice: yes. |
| A10 | Data and time | NONE | Two activities: read an analogue clock and pick the matching clock (`g1Clock`), and read simple data displays (`g1Data`: pictogram, tally table, bar chart). SVG clock built from `handAngles({hour, minute})`, the same data as the answer. | `src/grade1Late/dataTime.ts`, `clock.ts`, tests `dataTime.test.ts` (16), `flow.test.tsx` (hands drawn from the answer's time) | **Scope needs verification.** No detailed Grade 1 source was available, so every range below is a product choice, not a book requirement. Missing: setting the hands, minutes beyond quarters, digital to words, calendar, units of time, creating a data table, probability. | Usable as practice; level of detail NOT verified against the Grade 1 book. Do not mark as complete. |

## Skills, ranges, intermediate results, level choice, answer format

Common: three levels `basic / intermediate / hard`, the default is `basic` and the child chooses the level on the setup screen (same as the other units, no placement). Question counts 5, 10, 20 (default 5). No timed personal challenge (young children: practice only, `supportsChallenge: false`). Wrong answers return to the same question with a short hint that never states the answer. Each question has exactly one right answer; all other options are distinct.

### A08

| Activity | Skill | basic | intermediate | hard | Answer format |
| --- | --- | --- | --- | --- | --- |
| Sequence | Find the missing term of 5 numbers | +1, terms 1-50 | +1, -1, +10, -10 (tens start on a whole ten), 1-100 | also +-2, +-5 (start on a multiple of 5), +-10 from any start | choose 1 of 4 numbers |
| Tens and ones | Count rods and cubes; split a number; count full tens | count: 1-4 tens, 0-9 ones (total up to 49, no regrouping) | count to 99; split `47` into `40 + 7` | count with 10-19 loose ones (regrouping, total up to 99); split; count full tens in up to 100 dots | choose; split answers are `a + b` strings, only the whole-ten-plus-digit form is correct |
| Hundred chart | Hidden number; 1 or 10 more/less | full chart slice of 3 rows, no empty squares | 3 rows, 3 empty squares | 4 rows, 6 empty squares, also 20 more/less | choose 1 of 4 numbers |
| Compare | Sign, groups, largest/smallest | numbers 10-69 with different tens, groups with different tens | same tens allowed, largest/smallest of 3 numbers | digit swaps (47/74), equal numbers, 100, regrouped groups (equal totals possible), 4 numbers | sign `<` `=` `>`, group A / B / equal, or a number |

Intermediate results: not applicable (single-step questions). Every number stays in 1..100; chart "one more/less" never wraps across a row end; the hidden chart cell always keeps a visible neighbour.

### A09

All numbers are whole tens (10..100, 0 only as a result of subtraction on hard). Built in units of ten, so a total never passes 100 and a difference is never negative.

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| Add | sum up to 50, rods picture | sum up to 100 | sum up to 100, type the answer |
| Subtract | minuend up to 50, result at least 10, rods with crossed rods | up to 100, result at least 10 | up to 100, result may be 0, type the answer |
| Missing number | `a + ? = c`, `c - ? = b`, up to 50 | all four forms (missing first or second number) up to 100 | same, type the answer |

Answer formats: choice of 4, or a typed whole number. Typed answers accept spaces, leading zeros and Arabic-Indic digits; they reject decimals, signs, text and empty input. Distractors always include the "forgot the zero" slip (30 + 20 -> 5).

### A10 (needs verification)

Every item below is a **product choice**, not a requirement from the Grade 1 book.

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| Clock | read whole hours (3:00) | whole and half hours; also pick the clock that shows a given time | adds quarter hours (3:15, 3:45) |
| Data | pictogram, 3 rows, up to 6 each; count, most, least | tally table, 4 rows, up to 10; adds "how many more" | tally or bar chart, 4 rows, up to 10; adds "how many together" |

Clock: the answer is the digital time `H:MM`; the face is an SVG drawn from `handAngles` (the hour hand creeps between numbers). Wrong clock times are the likely misreadings (next hour, other minute, hands swapped). Data: counts in a row are all different, so "most/least" has exactly one answer; "how many more" always puts the longer row first. Shapes differ per row as well as colour. Three themes (fruit, pets, toys), 12 item names.

## Product decisions made (no questions asked, per the brief)

1. Three topics, nine activities, one engine per topic (`numbersTo100.ts`, `wholeTens.ts`, `dataTime.ts`) sharing only `common.ts` (distractors, seeded question building, number parsing).
2. Hundred chart numbering is 1..100, ten per row, 1 at the left, and the chart is left-to-right even on an RTL page (like a number line). Data charts are also left-to-right for the same reason.
3. Whole-ten subtraction hard may produce 0; other levels never do.
4. Sign options show the symbol plus a word (greater than / less than / equal to), to help children who confuse the direction of `<`.
5. No timed challenge for Grade 1, so no records and no "beat this record" link (`recordLink.ts` is untouched).
6. Hints after a wrong answer explain the idea but never reveal the answer. The shared screen's own feedback line is hidden for these activities (`hideBuiltinFeedback`) because it prints the correct answer; the Grade 1 view has its own feedback with an icon and text.
7. Typed entry only for A09 hard (everything else is a visual choice).
8. Skill ids for progress tracking: the activity ids themselves (`g1Seq100`, `g1Group100`, `g1Chart100`, `g1Compare100`, `g1TensAdd`, `g1TensSub`, `g1TensMissing`, `g1Clock`, `g1Data`), recorded through the existing training-session tracking. No new mastery metrics and no diagnostic.

## Plumbing and conflict surface with the A01-A07 branch

New directory `src/grade1Late/` holds everything (engines, visuals, question view, pages, routes, registry, CSS `grade1Late.css`, tests) and 8 new i18n fragment files (`grade1Late.{common,numbersTo100,wholeTens,dataTime}.json`, he and en).

Grade 1 already existed in `KNOWN_GRADE_IDS` and the grade-card list is generic (`GradePage`), so no grade entry was needed: Grade 1 appears on `/start` and `/grade/1` as soon as it has a playable topic. Shared files touched (one or two lines each, spreads only):

- `src/data/topics.ts`: import, `...grade1LateTopics` at the end of `topics`, `...grade1LateTopicGames` in `TOPIC_GAMES`
- `src/training/registry.ts`: import and `...grade1LateActivities` in `PRIMARY_ACTIVITIES`
- `src/routes/primaryRoutes.tsx`: import and `...grade1LateRoutes()` at the end of the array
- `src/pages/GradePage.tsx`: three entries in `TOPIC_MOTIF`
- tests that assumed Grade 1 was empty: `src/data/__tests__/grades.test.ts` (Grade 5 instead of 1), `src/__tests__/routes.smoke.test.tsx` (redirect check uses `/grade/5`), `src/__tests__/brandShell.test.tsx` (call to action now opens `/grade/1`, the first grade with content). The A01-A07 branch will make the same three edits, so expect a trivial conflict there.

Licensing: activities are listed in `TOPIC_GAMES`, so `getActivityLicenseInfo` covers them with no change (first activity of a topic is free by position, as elsewhere).

## Tests and gates

Last run: `npx tsc -b` 0, `npx eslint .` 0, `npx vitest run` 253 files / 5052 tests passed (of which 61 are the new `src/grade1Late` tests), `build:primary` and `npm run build` 0; browser smoke `e2e/grade1LateA08A10.spec.ts` 12/12 passed against a `VITE_BAND=primary` build (preview port 4395). Screenshots at 390x844 and 1280x800 (basic and hard of each activity, hub, setup): `/private/tmp/claude-501/s/737998264711/scratchpad/g1late/shots/`. Test files: `numbersTo100.test.ts`, `wholeTens.test.ts`, `dataTime.test.ts`, `registry.test.ts` (registration, he/en key parity and placeholders, every key a generated question uses exists, no Hebrew in feature code), `flow.test.tsx` (real routes, real sessions); e2e `e2e/grade1LateA08A10.spec.ts` (a full 5-question practice for each of the 9 activities, typed answers, `/start` listing, no horizontal scroll at 390px).

## Not verified / blocked

- A10 scope against the Grade 1 book (see above).
- Hebrew wording was written for children but not reviewed by a teacher.
- Screen reader behaviour (aria labels exist; not tested with a screen reader).
- Touch behaviour verified only through Playwright desktop Chromium at phone and desktop viewport sizes, not on a real device.

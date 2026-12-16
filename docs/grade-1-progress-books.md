# Grade 1: closing the book-based gaps (src/grade1/books)

Source: the gap map `shvilim-grade1-gap-map.md` (rows "חלקי" and "חסר") and the four Shvilim Grade 1 books. PDF page = printed page + 2 in books 2 and 3 (book 1 and book 4 sampled around the printed pages given). All activities are practice only (5/10/20 questions, levels basic / intermediate / hard, no timed challenge), prefix `g1b` / `grade1Books`, routes `/grade/1/<kebab>`. Questions are original; no book text or art is copied. Drawings are SVG built from the same payload as the answer.

Scope marks: "verified" means I looked at those pages; "needs verification" means the unit is a product choice.

## Activities per gap row

| Gap row | Route | Activities | Scope |
| --- | --- | --- | --- |
| א-2-16 direct length comparison, א-2-17 indirect, א-3-14 non-standard units, א-3-15 centimetres | `/grade/1/length-measure` | `g1bLenCompare` (longer / shorter / longest / shortest, equal strips, shifted and tilted strips), `g1bLenIndirect` (ribbon laid along two far-apart strips; "does the stick fit"), `g1bLenUnits` (count clips / cubes / steps, compare, how many more), `g1bLenCm` (read a crayon on a ruler, start not at 0 on hard), `g1bRulerMark` (move a flag on the ruler) | verified against book 2 pp. 150-154, 158-162 and book 3 pp. 140-143, 152-156. Ruler up to 15 cm and "start not at 0" are choices: needs verification |
| א-2-15 place and direction A, א-3-13 place and direction B | `/grade/1/place-direction` | `g1bPlace` (above / below / beside; shelf neighbours), `g1bLeftRight`, `g1bNearFar` (nearest / farthest from a flag), `g1bGridPath` (follow arrows from "start", pick what is found) | verified against book 2 pp. 144-146 and book 3 pp. 134-137. "In front / behind" skipped (needs depth drawings) |
| א-2-08 whole and parts with mixed groups, א-2-10 scattered counting to 20, א-1-04 / א-3-02 (building) | `/grade/1/groups-counting` | `g1bMixedParts` (parts = the two kinds of object; whole count, missing count, pick the missing part), `g1bCountScattered` (6-20 scattered shapes, hard: count only one kind), `g1bTapCount` (tap to mark exactly N) | verified against book 2 pp. 58-61, 75-78. Totals to 10 in mixed groups: needs verification |
| א-1-04 build on the bar, א-3-02 "quick drawing", א-4-02 make ten | `/grade/1/build-it` | `g1bTenFrame` (tap counters onto 1-2 ten-frames, hard: place the sum of an exercise), `g1bMakeTen` (move counters from the second frame to fill the first), `g1bQuickDraw` (a rectangle is 10; pick the drawing for 11-20 or for 15 + 2) | verified against book 1 pp. 45-49, book 3 pp. 21-24, book 4 pp. 22-25. The book's 10-cell strip is a 5 x 2 ten-frame here so every square is a 44px tap target |
| א-3-11 / א-4-10 time, א-3-10 / א-4-09 data | `/grade/1/time-days-table` | `g1bClockSet` (tap the number a hand points to; hard: long hand for o'clock / half past), `g1bDuration` (hours passed between two o'clock clocks; early / on time / late), `g1bDays`, `g1bMonths`, `g1bTable` (number or tally table: marked row, most / least, total) | clock and duration verified against book 3 pp. 118-123 and book 4 pp. 106-109 (whole hours only there). Days of the week, months (civil months, Jan-Dec) and the table task: needs verification, not seen in the sampled pages |

20 activities in 5 topics. Each has a lesson-free list page; hint after a wrong answer never states the answer; retry stays on the same question.

## Skipped, with reasons

- Geometry, solids, money, pictograms, and all open "עולים שלב" tasks, as instructed (not auto-gradable).
- Row 7 (tens + ones for 91-100): book 4 pp. 91-94 (chapter ג) is whole tens only (30 + 40, 100 - 90), which `grade1WholeTens` already covers. No gap, nothing built.
- Setting the minute hand to arbitrary minutes, quarter hours, minutes: not in the sampled book pages.
- "Front / behind" position words, writing digits by hand, sticker / drawing tasks: not auto-gradable.
- Book 2 pp. 67-72, 137-142, 167-185 and book 3 pp. 79-84, 128-132, 166-185 (unknown or out-of-scope chapters) were not read.

## Design notes

- Interaction without typing: choice buttons (words, shapes, small groups, drawings, numbers), tap on clock numbers, tap on shapes, tap on ten-frame squares, +/- stepper for the ruler flag. Check buttons are 56px high; every tap target is at least 44px (verified in e2e at 390px).
- Numerals and times are LTR (MathText); SVG scenes are forced `direction: ltr` so "right / left" mean the right and left of the picture.
- Prompts are short imperative plural or "which / how many" questions (no gendered forms).
- The "left / right" words are the picture's physical sides; start square, arrows and flags are drawn, not described.
- Exam composer: the module follows the convention (`registry.ts` exporting `grade1BooksActivities`, `QuestionView.tsx` exporting `Grade1BooksQuestionView`), so `src/exam/examScenes.tsx` glob was widened from `grade{2,3,5}` to `grade{1,2,3,5}`. The other grade-1 modules (a04a07, grade1Late) keep their explicit scene code and are unaffected (a04a07's registry matches the glob but has no `QuestionView.tsx`, so it is skipped). Unit test checks every `g1b` activity gets a custom exam scene.

## Shared files touched (one-line additive)

`src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`, `src/exam/examScenes.tsx` (glob).

## Evidence

- Engines: `src/grade1/books/{length,place,groups,build,timeTable}.ts`; tests `__tests__/engines.test.ts` (answers recomputed from the drawn data, level boundaries, seed replay), `registry.test.ts` (registration, licensing, picker, exam scene, he/en parity, no hard-coded Hebrew), `flow.test.tsx` (real routes).
- e2e: `e2e/grade1Books.spec.ts` (full practice per activity, 390px no-overflow at all levels, 44px targets).

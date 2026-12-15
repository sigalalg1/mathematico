# Grade 2 progress, part A: B01, B02, B03, B04, B09, B10 (base arithmetic)

Branch: `feature/grade2-a` (from `origin/main`). Local commit only: no push, no PR.
Scope: B01-B04, B09, B10. B05-B08 (multiplication/division) and B11/B14 (length/time) are other branches.

Sources: `docs/coverage/primary-coverage-audit.md` rows B01-B15, the curriculum map `shvilim_topics_a_f.md`, and the Grade 1 spec/implementations as the pattern. **No Grade 2 textbook material was available**, so every range, level and question type below is a product choice, not a book requirement. Where a choice is a real curriculum question it is marked "needs verification" and should not be presented as complete before a teacher or the book confirms it.

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 2) | Needs verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | Add/subtract to 20 | BASIC (`facts-to-20` only) | New topic `grade2AddSub20` (shown as "מספר חסר וכפולות עד 20", so it does not collide with the existing `facts-to-20` activity name) with a short lesson (make ten, missing number, doubles, near doubles) and two activities: missing-number equations (`g2MissingTo20`) and doubles/halves/near doubles (`g2Doubles20`). `facts-to-20` is untouched. | `src/grade2/a/addSub20.ts`, `lessons.ts`; tests `engines.test.ts` (B01 block), `flow.test.tsx`; e2e `e2e/grade2A.spec.ts` | No word problems (a separate B-row); no number-line placement practice. | Ready for practice. | No |
| B02 | Place value, even/odd | BASIC (`decimalPlaceValue`, grade 4) | New topic `grade2PlaceValue` with two lessons (tens and ones; even and odd) and five activities: tens and ones (`g2TensOnes`), sequences to 100 (`g2Seq100`), comparison (`g2Compare100`), even/odd (`g2EvenOdd`), parity of sums and differences (`g2ParitySums`). | `placeValue.ts`, `evenOdd.ts`; tests (B02 block) | Even/odd depth for Grade 2 is a product choice: recognise, classify, next even/odd, parity of sums/differences as a pattern; no proofs, no "sum of three". Ordering a list of 4+ numbers not covered. | Ready for practice. | **Yes**: the even/odd scope and the parity-of-sums level |
| B03 | Add/subtract, no regrouping | BASIC (`arithmeticTwoDigitPlain`, 99 limit) | New topic `grade2AddSubPlain` with a lesson and three activities (`g2PlainAdd`, `g2PlainSub`, `g2PlainMissing`). Results may reach 100 only through whole tens at the hard level (`60 + 40`, `100 - 40`). | `calc100.ts`; tests (B03/B04 block) | No word problems; no mental-strategy variants (bridging tens). | Ready for practice. | Minor: whether 100 belongs here |
| B04 | Add/subtract with regrouping | BASIC | New topic `grade2AddSubRegroup` with a lesson and three activities: add (`g2RegroupAdd`), subtract (`g2RegroupSub`), mixed practice with a "do we need to regroup?" question (`g2RegroupMixed`). Vertical display with the regrouping marks at basic, the column alone at intermediate, typed answers at hard. | `calc100.ts`, `columns.ts`, `visuals/VerticalCalc.tsx` | Minuends up to 99 only for subtraction (no `100 - 37`, which needs a borrow across a zero). | Ready for practice. | No |
| B09 | Numbers to 1,000 | BASIC (`decimalPlaceValue` basic 100-9,999) | New topic `grade2NumbersTo1000` with a lesson and four activities: hundreds/tens/ones (`g2Hundreds`), sequences (`g2Seq1000`), comparison (`g2Compare1000`), grouping in tens and hundreds (`g2Grouping`). The level is the range: basic 100-200, intermediate to 999 (no zero digits), hard to 1,000 with zeros. | `numbersTo1000.ts`; tests (B09 block) | No number-line placement; no rounding. | Ready for practice. | The 200 then 1,000 progression is taken from the task, the exact stages are ours |
| B10 | Column (vertical) calculation | NONE | New topic `grade2Vertical` with a lesson and three activities: vertical addition (`g2VerticalAdd`), vertical subtraction (`g2VerticalSub`), and column questions (`g2VerticalColumns`: which layout is lined up, which digit goes in a column, does a column regroup). Typed answers from the intermediate level. | `vertical.ts`, `columns.ts`; tests (B10 block) | The answer is typed as a whole number; the child does not type digit by digit into the columns. | Ready for practice. | **Yes**: three-digit column calculation at the hard level may be beyond Grade 2 (kept because the task says numbers to 1,000) |

## Design decisions

- **Own engines, reusing the Grade 1 kit.** The existing Grade 2 `arithmeticFluency` activities are bound to their own page and are left untouched. The new module `src/grade2/a/` follows the `src/grade1Late/` pattern: one pure seeded builder per activity, a payload that carries the picture data, a registry file, a hub page, an activity page, a lesson page and a route function. The small helpers (`pickDistractors`, `shuffledOptions`, `parseWholeNumber`) and the question shell CSS classes of `grade1Late` are imported, not edited.
- **Regrouping definition (B03/B04).** "Regrouping" means the ones column: a carry when the ones add to 10 or more, a borrow when the top ones are fewer than the bottom ones. Whole-tens facts that reach 100 (`70 + 30`, `100 - 40`) are tens facts and stay in B03.
- **No zero chains.** Subtraction minuends never contain a zero digit in the column-calculation engine, so a regrouping mark is always one plain step.
- **One source for the marks.** `columnMarks` (`columns.ts`) decides which column carries or borrows; the engines use it for the answers and `VerticalCalc` uses it for the marks, so the drawing and the answer cannot disagree.
- **Practice only.** Three levels (basic, intermediate, hard), 5/10/20 questions, no timed challenge, same as Grade 1.
- **Lessons** live under `<topic>/learn/<lessonId>` (a path that cannot clash with an activity id), reuse the Grade 1 lesson look (progress dots, mascot, one sentence, back/next) and, for the B01 lesson, the Grade 1 number-line and group scenes.
- **Routes (all primary band):** `/grade/2/add-subtract-20`, `/grade/2/place-value-even-odd`, `/grade/2/add-subtract-100`, `/grade/2/add-subtract-regroup`, `/grade/2/numbers-to-1000`, `/grade/2/vertical-calc`; activities at `<topic>/<activityId>`.

## Ranges and levels

| Activity | basic | intermediate | hard | Answer |
| --- | --- | --- | --- | --- |
| `g2MissingTo20` | `a + ? = c`, `? + b = c`, `a - ? = r`, never crossing ten | all four forms, always crossing ten, total up to 20 | same, typed | choice / typed |
| `g2Doubles20` | doubles 1+1 to 10+10, rows of dots | doubles and halves (`? + ? = 14`) | adds near doubles (`6 + 7`), typed | choice / typed |
| `g2TensOnes` | count rods and cubes, 10-59 | to 99: count, tens in, ones in, expanded form | value of a digit, expanded form with a missing part, typed | choice / typed |
| `g2Seq100` | step 1 or 10 | steps 2, 5, 10, 1 | also descending, and the number before, after or between | choice |
| `g2Compare100` | different tens, blocks | same tens, swapped digits, equal numbers | `30 + 5 ? 53`, largest/smallest of three, includes 100 | `<` `=` `>` / number |
| `g2EvenOdd` | to 20, dots in pairs | to 100, which number is even/odd | the next even/odd number | even/odd / number |
| `g2ParitySums` | sum of numbers to 10, dots in pairs | sums and differences to 50, "even + odd" rules | which of four exercises gives an even/odd result | even/odd / expression |
| `g2PlainAdd` / `g2PlainSub` | 2-digit +/- whole tens or one digit, blocks | 2-digit +/- 2-digit, no regrouping, up to 99 | up to 100 through whole tens, typed | choice / typed |
| `g2PlainMissing` | the second number | first or second number | same, typed | choice / typed |
| `g2RegroupAdd` / `g2RegroupSub` | 2-digit +/- one digit, column with marks | 2-digit +/- 2-digit, column without marks | to 100 for addition, typed | choice / typed |
| `g2RegroupMixed` | add and subtract, column with marks | also "do we need to regroup?" | typed, also the regroup question | choice / yes-no / typed |
| `g2Hundreds` | 100-200 with blocks | to 999, no zero digits | zeros allowed, expanded form typed | choice / typed |
| `g2Seq1000` | 100-200, step 1 or 10 | to 999, step 1, 10, 100 (counting over a hundred) | to 1,000, steps 1, 2, 5, 10, 50, 100, descending, before/after/between | choice |
| `g2Compare1000` | 100-200, blocks | to 999, largest/smallest of three | to 1,000, expanded form, zeros | `<` `=` `>` / number |
| `g2Grouping` | rods of ten (110-200), tens in a number | tens and hundreds to 999 | to 1,000, whole tens in any number, typed | choice / typed |
| `g2VerticalAdd` / `g2VerticalSub` | 2-digit, no regrouping | 2-digit with regrouping, marks shown, typed | 3-digit with regrouping, typed | choice / typed |
| `g2VerticalColumns` | which layout is lined up, ones digit | which digit, does the column regroup | 3-digit columns | choice |

## Tests

- `src/grade2/a/__tests__/engines.test.ts`: every builder x level x seeds (count, unique ids, one right answer among distinct options, grading of padded/near-miss/non-numeric input, repeatability, no identical question in a row) and the per-topic rules (ranges, ten-crossing, regrouping, parity, zeros, 1,000, column marks).
- `src/grade2/a/__tests__/registry.test.ts`: topics, activities, licensing, topic picker, practice-only, key parity he/en with placeholders, every translated key a question uses, no hard-coded Hebrew.
- `src/grade2/a/__tests__/flow.test.tsx`: the pictures (column marks, shifted layout, base-ten pieces) and real sessions through the routes (lesson, choice with hint, typed answer).
- `e2e/grade2A.spec.ts` (primary build): a full practice of every activity, every lesson, a typed hard session, a 390px no-overflow check and 44px targets.

## Gate results

`npx tsc -b`, `npx eslint .` clean; full `npx vitest run`: 265 files, 5431 tests pass (this branch adds 3 files, 43 tests); primary e2e `e2e/grade2A.spec.ts`: 30 pass (20 full practices, 7 lessons, typed hard session, 390px no-overflow plus 44px targets, topic listing); `VITE_BAND=primary` and `npm run build` succeed. Screenshots (390x844, 1280x800) in the session scratchpad `shots-g2a`.

## Shared files touched (one-line additive)

`src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`.

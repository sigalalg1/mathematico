# Grade 6, part B progress (issue #148)

Branch `feature/grade6-wp-b`. Primary band only; the middle band and the no-band app are unchanged. Arithmetic scope only: signed numbers are excluded and there is no gematria. Source for scope: `docs/grade-6-gap-map.md` (book numbers and printed page ranges only; no textbook text, scenes or data are used).

## How the work was split

Work packages (WPs) of the gap map that were still open at the start, signed numbers excluded, in order:

1. WP1 remainder: `grade6FractionDivWhole` (the first two WP1 topics, quotient and times-whole, already existed)
2. WP2: fraction times fraction, fraction divided by fraction
3. WP5: decimal shift and multiply
4. WP6: decimal division, fraction as a decimal
5. WP7: decimal number line, density (and possibly `grade6MultiStep`)
6. WP8: ratio, ratio split, scale
7. WP9: motion, mixed number systems, multi-step (without `grade6SignedIntro`)

Part A (parallel agent) took the odd positions: 1, 3, 5, 7. Part B (this branch) took the even positions: **WP2, WP6, WP8**. Already in `dev` before this work: fractions, fractionOfQuantity and percent.

## What was built

Three packages under `src/grade6/`, each discovered by the shell through `registry.ts` and `routes.tsx` (no shared file was edited). All activities are practice only, with three levels (basic, intermediate, hard), 5/10/20 questions, seeded random only, exact answers (integers, thousandths for decimals, no floating point deciding anything), and an explanation after a wrong answer. Each topic has one short lesson of three steps.

| Package | Topic id | Path | Activities (id) | View |
|---|---|---|---|---|
| `fractionMulDiv` (WP2) | `grade6FractionTimesFraction` | `/grade/6/fraction-times-fraction` | `g6FfArea`, `g6FfCompute`, `g6FfMixed`, `g6FfCompare`, `g6FfStory` | Grade 5 fractions view |
| `fractionMulDiv` (WP2) | `grade6FractionDivFraction` | `/grade/6/fraction-div-fraction` | `g6FdHowMany`, `g6FdCompute`, `g6FdFactors`, `g6FdMixed`, `g6FdStory` | Grade 5 fractions view |
| `decimalDivision` (WP6) | `grade6DecimalDivide` | `/grade/6/decimal-divide` | `g6DdWhole`, `g6DdByDecimal`, `g6DdFamily`, `g6DdCompare`, `g6DdStory` | Grade 5 decimals view |
| `decimalDivision` (WP6) | `grade6FractionToDecimal` | `/grade/6/fraction-to-decimal` | `g6FtdDivide`, `g6FtdRemainder`, `g6FtdMatch`, `g6FtdCompare`, `g6FtdStory` | Grade 5 decimals view |
| `ratioScale` (WP8) | `grade6Ratio` | `/grade/6/ratio` | `g6RaWrite`, `g6RaSimplify`, `g6RaMissing`, `g6RaBatch`, `g6RaMix` | Grade 5 decimals view |
| `ratioScale` (WP8) | `grade6RatioSplit` | `/grade/6/ratio-split` | `g6RsParts`, `g6RsSplit`, `g6RsFraction`, `g6RsDifference`, `g6RsStory` | Grade 5 decimals view |
| `ratioScale` (WP8) | `grade6Scale` | `/grade/6/scale` | `g6ScConvert`, `g6ScFind`, `g6ScCompare`, `g6ScArea`, `g6ScStory` | Grade 5 decimals view |

Seven topics, 35 activities, 7 lessons. Copy lives in three new fragment files (`grade6FracMulDiv.json`, `grade6DecDiv.json`, `grade6RatioScale.json`, Hebrew and English). The tests are in each package's `__tests__` and in `src/grade6/__tests__/partB.helpers.ts` (shared checks: registry shape, Hebrew/English parity, every referenced key translated, originality denylist, no hard-coded Hebrew). The e2e spec is `e2e/primaryGrade6PartB.spec.ts`.

## Decisions

- The part-of-a-part picture of `g6FfArea` reuses the existing fraction `bar` visual (a bar of b parts, a of them coloured, every part cut into c pieces), so no new visual kind and no edit to a shared type union was needed.
- Decimal division stories and the fraction/decimal stories put the fraction on the math line (drawn stacked) and never inside a prompt sentence, because the Grade 5 decimals view shows prompts as plain text.
- Fractions that become decimals use only denominators that divide 1,000, so every decimal is exact to three places. The hard ratio-split percent question only uses totals that give an exact percent.
- Ratio answers are chosen from ratios (the order matters, so the wrong options include the swapped ratio, the part-to-whole ratio, and, for "simplest form", equal ratios that are not yet simplified). Exactly one option is the answer in every question (tested).
- The scale topic has no drawing (as the gap map says). Real lengths are in metres or kilometres by scale; areas ask for the real area from a plan (the square of the scale).

## Skipped or deferred

- `g6DdVertical` (long division in columns) from the gap map: no vertical-division picture exists in the shared decimals view, and a new visual would have needed a shared type change. Replaced by `g6DdCompare` (is the quotient larger or smaller than the number divided).
- `g6FtdOrder` (sorting fractions and decimals together): the shared views have no sorting control for mixed notations. Replaced by `g6FtdCompare` (a fraction against a decimal).
- Fractions with a repeating decimal (the hard level of the gap map's `grade6FractionToDecimal` mentions rounding): left out, since the exact-answer rule excludes them.
- `g6RaStory` of the gap map became `g6RaMix` (which of four mixes is stronger) and the word-problem coverage is in `g6RaBatch` and the three story activities of the other topics.
- A drawing of the part-of-a-part rectangle (gap map WP2 note) beyond the bar: not built.
- No `ScArea` enlargement (area of an enlargement) beyond the plan-to-real area.

## Gates

See the report of the branch for the gate results (tsc, eslint, the full vitest run, both builds and the Playwright specs).

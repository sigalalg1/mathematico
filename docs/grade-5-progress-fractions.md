# Grade 5 progress, fractions: book 14 chapters A-G, plus a review of the book 13 fractions

Branch: `feature/grade5-fractions` (from `origin/main`). Local commit only: no push, no PR.
Sources: the owner's textbooks "שבילים פלוס" 13 and 14 (grade 5), read as scanned PDFs. Page numbers below are the printed numbers (the PDF page is printed + 1 in book 14). Only a few sample pages per chapter were read to fix the scope, the number ranges and the wording style; no book text or illustration is copied, all questions are original.

Grade 5 is enabled in the primary app by this branch: `gradeHasContent(5)` turns true as soon as the first Grade 5 topic exists (the `grades.5` copy and the grade id were already there), so no hub or pill code changed.

## Status per book chapter

| Chapter (book 14) | Printed pages | Topic and activities | What was verified in the book | Needs verification |
| --- | --- | --- | --- | --- |
| A. Equal fractions | 4-7 | `grade5FractionsEqual`: `g5EqualPicture` (a bar cut into finer cells: which fraction describes the coloured part; fill in an equal fraction from a picture; name the same part with a smaller fraction) | verified against book 14 pp. 4-5 (bars cut by dotted lines, "fill in 1/3 = ?/18") | Whether the book wants circles and number-line pictures too; only bars are drawn |
| B. Expansion | 8-27 | `g5Expand` (fill the numerator or the denominator, find the expansion factor, pick the equal fraction; expand arrows with the factor) | verified against book 14 pp. 8-10 (expansion by a factor with arrows, the "same value" rule) | Largest factor and denominator the book reaches in pp. 11-27 (not read) |
| C. Reduction | 28-36 | `g5Reduce` (fill after reducing, reduction factor, reduce by a given factor, simplest form, "is it in simplest form") | verified against book 14 pp. 28-29 (grouping cells, the reduce rule with arrows) | The book may keep "simplest form" for chapter D; here it is a hard-level task as well |
| D. Expansion and reduction together | 37-54 | `g5ExpandReduce` (expand then reduce in a chain, which operation and factor took one fraction to the other, are two fractions equal, the odd one out of four) | verified against book 14 pp. 37-38 (expansion/reduction chains, the cycle, "which factor") | The "magic trick" return-to-start chains (p. 37 ex. 2) and the cycle drawing are not drawn; the chain question covers the idea |
| E. Common denominator | 55-72 | `grade5FractionsCompare`: `g5CommonDenominator` (is N a common denominator, pick one, the smallest, rewrite with it), `g5CompareFractions` (< = > for fractions and mixed numbers), `g5OrderFractions` (order three fractions) | verified against book 14 pp. 55-57 (common multiples of the denominators), 61-62 (common denominator definition, "is 24 a common denominator"), 67-68 (ordering, comparing cake parts, mixed numbers) | The common-multiple balloon puzzle (p. 55) and the Venn "out of the box" tasks are not built; the same idea is in `g5CommonDenominator` |
| F. Adding and subtracting with different denominators | 73-99 | `grade5FractionsAddSub`: `g5AddSubFractions`, `g5FractionGap` (the missing fraction), `g5MixedAddSub` (mixed numbers, carrying and breaking a whole) | verified against book 14 pp. 73-75 (two jugs, expand to 12ths, add), 83-84 (sums and differences, missing parts), 91-92 (subtracting a fraction from a mixed number by breaking a whole) | Whether the book requires the result in simplest form; the grader accepts every equal fraction (see decisions) |
| G. Word problems with fractions | 100-108 | `grade5FractionsWords`: `g5WordsParts` (what part was read / painted / filled, what is left, the difference, "less than"), `g5WordsWeights` (kilograms in boxes: repeated addition, two kinds, "more than"), `g5WordsQuantity` (a fraction of a quantity, two fractions, what is left) | verified against book 14 pp. 100-102 (dried-fruit boxes, hours of play, two buckets of olives) | Multi-step problems of pp. 103-108 and the "number sequence" tasks are not built |
| Book 13 part A (review) | 4-103 (contents page only) | `grade5FractionsReview`: `g5MixedNumbers` (improper fraction and mixed number, between which wholes), `g5SameDenominator` (equal denominators, with mixed numbers), `g5FractionOfQuantity` (3/4 of 24, find the whole), `g5FractionQuotient` (pizzas shared among children, k / m) | **needs verification**: scope was taken from the contents page of book 13 (pp. 3, 4) only: chapters A (the fraction as part of a whole), B (fractions on a number line), C (mixed numbers), D (operations with equal denominators), E (fraction of a quantity), F (fraction as a division) | Everything: ranges and level cut-offs are product choices; the grade 4 fractions unit (`fractionsPart1*`) already covers the fraction as a part, the number line and "which is greater", so those were not rebuilt |

## What was skipped, and why

- Book 13 fractions on the number line (B) and the unit fraction as part of a whole (A): the grade 4 unit `fractionsPart1` already has `fraction-number-line`, `build-a-fraction`, `which-is-greater`, `fraction-of-collection`. Not duplicated; the grade 5 review adds only what that unit lacks (mixed numbers, equal-denominator arithmetic, fraction of a quantity, fraction as a division).
- Venn-diagram "out of the box" tasks, balloon-gift puzzles, number sequences by rule and the "catch the cat" game boards printed beside the fractions chapters: not fraction skills. Skipped.
- Drawing and colouring tasks (the child colours a bar, draws lines): the practice is choose or type; the pictures are drawn from the question and not drawn by the child.

## Design decisions (all product choices unless a book page is quoted)

- **Fraction display.** Engines keep fractions as plain text (`3/4`, `2_3/4` for a mixed number) and one renderer (`visuals/renderFracText.tsx`, `visuals/Stacked.tsx`) turns every occurrence in a prompt, an expression, an option or a hint into a stacked fraction (whole part in front for a mixed number, an empty box for a `?`). No "1/2" is ever shown; the e2e test checks the visible text of every question at three levels. Numerals stay left to right (`dir="ltr"`, `unicode-bidi: isolate`) inside the Hebrew page. The accessible name of a fraction is its slash form ("3/4"), read aloud as such.
- **Pictures.** Bars (cells coloured from the numbers, dotted cuts), two bars to compare, a one-litre jug and two jugs (the book's measuring jugs), and the expand/reduce arrows with the factor on a curved arrow. Each picture is built from the same payload as the answer.
- **Answers.** `choice` (pick one), `number` (a whole number), `fraction` (numerator over denominator, two fields, stacked), `mixed` (whole part, numerator, denominator). A fraction answer is graded by its value (`valueGrader`): `6/8` is accepted for `3/4`. Two stricter modes: `simplest` (lowest terms, for "reduce all the way") and `mixedForm` (a whole number and a proper fraction, for "write as a mixed number"). A half-filled fraction is refused with a short message instead of being marked wrong.
- **Levels.** Basic: small denominators, a picture or arrows where the book has them, choose the answer. Intermediate: wider ranges, typed answers, no arrows. Hard: largest ranges, improper fractions, typed answers, no picture help. Exact ranges per activity are in the table below.
- **Distractors.** The wrong options are the typical slips: adding the same number to both parts instead of multiplying, changing only the numerator or only the denominator, adding numerators and denominators, forgetting to expand. Two wrong options never have the same value as each other or as the answer (except the "odd one out" question, whose options are three equal fractions and one that only looks equal).
- **Results above one whole.** Addition and subtraction at the intermediate and hard levels may give a result above 1; those questions ask for a mixed number (whole part field), the others for a fraction.
- **Practice only.** Three levels, 5/10/20 questions, no timed challenge, no records.
- **Routes (primary band):** `/grade/5/equal-fractions`, `/grade/5/common-denominator`, `/grade/5/add-subtract-fractions`, `/grade/5/fraction-word-problems`, `/grade/5/fractions-review`; activities at `<topic>/<activityId>`, lessons at `<topic>/learn/<lessonId>`.
- **Lessons (short, step by step, with pictures):** `expand-and-reduce` (4 steps), `common-denominator` (3), `add-different-denominators` (4), `solve-a-story` (3), `mixed-and-improper` (3).

## Ranges and levels

| Activity | basic | intermediate | hard | Answer |
| --- | --- | --- | --- | --- |
| `g5EqualPicture` | denominators 2-4, cut into 2-3 | 2-6, cut into 2-4, plus naming a part with the smaller fraction | 3-8, cut into 2-5, fill in without the colour | choice / typed number (hard fill) |
| `g5Expand` | denominators 2-6, factor 2-3, result denominator up to 24, arrows with the factor | 2-10, factor 2-5, up to 50 | 2-12, factor 2-10, improper fractions, up to 99 | choice / typed number |
| `g5Reduce` | factor 2-3, denominators up to 24, arrows | factor 2-6, up to 54; simplest form; "is it in simplest form" | factor 2-9, up to 99, improper; simplest form typed | choice / typed number / typed fraction |
| `g5ExpandReduce` | expand then reduce, factors 2-3, how it was done | also reduction steps, equal or not | larger fractions, odd one out, typed | choice / typed fraction |
| `g5CommonDenominator` | one denominator a multiple of the other (up to 18) | denominators up to 10, the smallest common denominator | up to 12, typed smallest, rewrite with a larger one | yes/no, choice, typed number |
| `g5CompareFractions` | multiple denominators, two bars drawn | different denominators up to 10, equal fractions | up to 12, mixed numbers | `<` `=` `>` |
| `g5OrderFractions` | three fractions, common denominator up to 24 | up to 36 | up to 60, improper fractions as mixed numbers | choice (three orderings) |
| `g5AddSubFractions` | multiple denominators, result below 1, jugs for addition | denominators up to 10, results may pass 1 | up to 12, results up to 2 | choice / typed fraction or mixed number |
| `g5FractionGap` | complete to a whole or to a bigger fraction | also `total - ? = known` | denominators up to 12 | choice / typed |
| `g5MixedAddSub` | no carry and no break, related denominators | carry or break one whole | unlike denominators, mixed + mixed | typed mixed number |
| `g5WordsParts` | total, left, difference; related denominators | adds "less than", denominators up to 10 | up to 12 | choice / typed fraction |
| `g5WordsWeights` | boxes of one kind, below 1 kg | two kinds, "is it more than N kg" | more boxes, up to 12 | choice / yes-no / typed |
| `g5WordsQuantity` | one fraction of up to 60 | two fractions of up to 120 | what is left, up to 360 | choice / typed number |
| `g5MixedNumbers` | denominators up to 5, wholes up to 3 | up to 9, "between which wholes" | up to 12, wholes up to 9 | typed mixed number / choice / typed number |
| `g5SameDenominator` | denominators up to 8, result below 1 | up to 12, mixed numbers | up to 20, mixed with break and carry | choice / typed |
| `g5FractionOfQuantity` | quantity up to 40, fifths and smaller | up to 90, and find the whole | up to 240, denominators up to 12 | choice / typed number |
| `g5FractionQuotient` | k < m, up to 6 children | k up to 2m, result above 1 | up to 12 children, "which fraction is this division" | typed fraction / choice |

## Tests and gates

Results on this branch: `npx tsc -b` and `npx eslint .` clean; full `npx vitest run` 296 files, 6098 tests, all passing; the four builds (full, primary, middle, licensing) succeed; full Playwright 832 tests: 826 passed, 5 skipped (as on main), and the one failure found on the way (a topic-picker e2e that expected Grade 5 to be an empty pill) is fixed. Test files: `src/grade5/fractions/__tests__/engines.test.ts` (fraction arithmetic, every builder x 3 levels x 3 seeds: count, unique ids, one correct answer, wrong options rejected, repeatable, never the same question twice in a row; sound-spec checks over hundreds of generated problems per generator and level; value grading, simplest form and mixed form), `registry.test.ts` (topics, ids, paths, licensing and picker registration, practice-only capabilities, lessons under `learn/`, he/en fragments with identical keys and placeholders, every key used by a generated question translated, no hard-coded Hebrew in the feature code), `flow.test.tsx` (the pictures are drawn from their numbers; fractions are stacked and have no slash; the hub and a lesson; a wrong pick shows a hint; a typed fraction in an unreduced form; refusing a half-filled fraction), and `e2e/grade5Fractions.spec.ts` (a full 5-question practice of each of the 17 activities, every lesson, a typed hard addition, a 390px check of every activity at three levels and every lesson: no sideways scroll, targets at least 44px, no slash fractions in the visible text).

## Existing tests that assumed Grade 5 was empty (updated, 4 one-line changes)

Grade 5 now has content, so four assertions about "a grade with no content" were moved to Grade 6, which stays empty: `src/__tests__/routes.smoke.test.tsx` (the redirect test now visits `/grade/6`), `src/data/__tests__/grades.test.ts` (Grade 6 has no topics), `src/components/primary/__tests__/primaryTopics.test.tsx` (the Grade 5 pill is enabled, the Grade 6 pill disabled), `e2e/primaryTopics.spec.ts` (the disabled pill is Grade 6). The two other Grade 5 branches will hit the same assertions; this branch already changed them, so they only need to keep the Grade 6 version when merging.

## Build note

In this sandbox the shared `node_modules` has no `@fontsource/rubik`, so `vite build` fails on `src/main.tsx` on every branch. The builds and previews for the checks above used a temporary Vite config outside the repo that aliases `@fontsource/rubik` to the copy in the `mathematico-font` worktree. The repo itself is unchanged.

## Training scene note for the exam composer (wired later by the coordinator)

Every activity here uses the shared training shell (`TrainingActivityScreen`, `TrainingActivityDefinition<G5Payload>`) with its own question view `Grade5QuestionView` (`src/grade5/fractions/QuestionView.tsx`), exactly like Grade 3 part A. To offer these questions in an exam, render `Grade5QuestionView` with the question from `activity.generateQuestions`; answers are graded by `question.grade`.

## Shared files touched (one-line additive)

`src/data/topics.ts` (one import line, `...grade5FractionsTopics,` after `...grade3ATopics,`, `...grade5FractionsTopicGames,` after `...grade3ATopicGames,`), `src/training/registry.ts` (one import line, `...(grade5FractionsActivities as TrainingActivityDefinition<unknown>[]),` after the `grade3AActivities` spread), `src/routes/primaryRoutes.tsx` (one import line, `...grade5FractionsRoutes(),` after `...grade3ARoutes(),`), `src/pages/topicMotifs.tsx` (one import line, `...grade5FractionsTopicMotifs,` after `...grade3ATopicMotifs,`). New files only otherwise: `src/grade5/fractions/`, `src/i18n/locales/{he,en}/fragments/grade5Fractions.*.json`, `e2e/grade5Fractions.spec.ts`, this document. Nothing else changed: no change to `src/data/grades.ts` (the grade id 5 and `grades.5` copy already existed), the bands, or any grade 4 file. The other two Grade 5 branches add their own topics the same way, in lines next to these.

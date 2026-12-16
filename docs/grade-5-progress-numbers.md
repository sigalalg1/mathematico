# Grade 5 progress, part "numbers": natural numbers, calculation, average and median, Roman numerals, time

Branch: `feature/grade5-numbers` (from `origin/main`). Local commit only: no push, no PR.
Module: `src/grade5/numbers/` (engines, one question view, hub and activity pages, registry, routes, he/en fragments `grade5Numbers.json`, `e2e/grade5Numbers.spec.ts`). Practice only: three levels (basic, intermediate, hard), 5/10/20 questions, no timed challenge, no lessons in this pass.

Sources: the owner's textbooks "שבילים פלוס" 13, 14, 15 (PDFs in Downloads). Printed page = PDF page - 1 in books 14 and 15. **The brief called book 13 "natural numbers A". Book 13 is "שברים חלק א" (fractions part A: contents p. 3, pages 4-103), so it was not used.** The natural-numbers chapters of this grade that were available are in book 15 (chapters A-D and time, "natural numbers part B"). The decimal-structure/columns and multiplication chapters of "natural numbers part A" are not in the three PDFs: the millions work below is checked only against book 15 chapter A (pp. 6-9, which is "large numbers from a million: review and deepening"). If the natural-numbers-A book exists, it should be viewed and the "big numbers" unit re-checked.

## Units and verification status

| Unit (topic id, route) | Activities | Book scope | Status |
| --- | --- | --- | --- |
| Long division (`grade5LongDivision`, `/grade/5/long-division`) | `g5DivOne`, `g5DivTwo`, `g5DivCheck` | book 15 pp. 26-45: pp. 27-29 (one-digit divisor, remainder, check by a chain exercise) and pp. 32-34 (two-digit divisor, "417 : 13 = 32 remainder 1") viewed | verified against book 15 pp. 27-34; pages 30-31 and 35-45 not viewed ("needs verification" of the harder cases: divisors that are multiples of ten, zeros inside the quotient, dividends above 9,999) |
| x and : 10, 100, 1,000 (`grade5Times10`, `/grade/5/multiply-divide-10-100-1000`) | `g5Mul10`, `g5Div10`, `g5MulWhole`, `g5DivEquiv` | book 15 pp. 10-12 viewed (x and : by 10/100/1,000 and 1,000,000, "3,400 : 34 and 3,400 : 340", missing factor/divisor, 300 x 40 by splitting) | verified against book 15 pp. 10-12 |
| Order of operations (`grade5OrderOps`, `/grade/5/order-of-operations`) | `g5OrderEval`, `g5OrderFirst`, `g5OrderSigns`, `g5OrderParens` | book 15 pp. 46-53: pp. 47-50 viewed (millions-sized exercises with x, :, +, -, brackets, "add the signs", "put the numbers in the places") | verified against book 15 pp. 47-50; p. 46 and 51-53 not viewed |
| Primes and factors (`grade5Primes`, `/grade/5/primes-factors`) | `g5PrimeKind`, `g5Factorization`, `g5FactorSet`, `g5FactorCount` | book 15 p. 39 ("factoring into primes for more multiplication exercises": prime = exactly two factors, composite = more, 1 is neither) | verified against book 15 p. 39 only; the number range (up to 1,200) and the factor-count activity are product choices: **needs verification** |
| Average and median (`grade5Average`, `/grade/5/average-median`) | `g5Mean`, `g5Median`, `g5MeanMissing`, `g5MeanPick` | book 15 pp. 117-155: pp. 118-120 (the average as an equal share), 134-135 (properties; "which groups have average 8", the average with a 0 added), 151-153 (the median: odd count = middle, even count = mean of the middle two) viewed | verified against book 15 pp. 118-120, 134-135, 151-153; pp. 121-133, 136-150, 154-155 not viewed |
| Big numbers (`grade5BigNumbers`, `/grade/5/big-numbers`) | `g5BigPlace`, `g5BigCompare`, `g5BigRound`, `g5Estimate` | book 15 pp. 6-9 viewed (numbers above a million on the number line, comparing numbers such as 23,245,012 with a missing digit, how many digits fit). Rounding and estimating by leading digit are product choices | place value and comparing verified against book 15 pp. 6-9; rounding and estimation: **needs verification** (the brief names "estimation" but the page was not located) |
| Roman numerals (`grade5Roman`, `/grade/5/roman-numerals`) | `g5RomanRead`, `g5RomanWrite`, `g5RomanCalc`, `g5RomanSeq` | book 14 pp. 115-126: pp. 115-120 and 123-125 viewed (I V X L C D M, subtraction rule, 2-39, "IX + XII", "V x III", CLXX, MCXL, 1,405, MMLV, sequences) | verified against book 14 pp. 116-125; pp. 121-122 and 126 not viewed |
| Time calculations (`grade5TimeCalc`, `/grade/5/time-calculations`) | `g5TimeDuration`, `g5TimeAfter`, `g5Clock24` | book 15 pp. 54-58: pp. 55-57 viewed (clock to digital, 24-hour times, the train timetable "how long is the ride", months and calendar) | durations and 24-hour conversion verified against book 15 pp. 55-57; **months, the Hebrew calendar and the analogue-clock drawing tasks (pp. 55-56) are not built** |
| Word problems (`grade5WordProblems`, `/grade/5/word-problems`) | `g5Words` | no single page range (multi-step problems on whole numbers; the average-with-missing-grade pattern is from book 15 pp. 118-120, 134) | product choice: **needs verification** |

Skipped on purpose: data-research project pages (book 15 from p. 161), negative numbers, powers; book 15 chapter B pp. 13-25 (multiplication algorithms and long-multiplication layouts), book 15 p. 38-45 detail beyond what is listed; lessons (the short picture lessons of grade 3 are not built here); pictures of long-division steps (the question shows the dividend-divisor frame only).

## Design decisions (all product choices unless a page is quoted)

- **Answer format.** Choices at basic; a typed whole number from intermediate (hard for some units). A typed answer may contain a thousands separator and Arabic-Indic digits; up to 12 digits. Wrong answers are plausible slips (a missed zero, the exact value for an estimate, the sum for an average).
- **Division of a number.** The remainder is always smaller than the divisor, the dividend stays below 10,000. The check by multiplication is "quotient x divisor + remainder = dividend" (book 15 p. 32). Division sign is ":" as in the books.
- **Order of operations.** Exercises are small trees; the printed text and the value come from the same tree and an independent parser in the tests confirms each. Every step is a whole non-negative number; right-hand operands of the same precedence are always bracketed so the printed order matches the solving order. Basic has two operations, no brackets, mixed precedence; hard has three operations with at least one bracket.
- **Roman numerals.** Standard spelling only (99 = XCIX, 1,999 = MCMXCIX), 1 to 3,999. The book shows "IC = 99" as an example of a large number; it is not generated and not accepted as the standard form. Wrong options are valid numerals of nearby numbers.
- **Time.** Times are within one day (no midnight wrap), 12 o'clock is left out of the 12/24-hour questions (noon and midnight are ambiguous in a child's wording). The 24-hour answer is chosen; the reverse asks for the hour only.
- **Big numbers.** Estimating rounds each number to its first digit and says so in the prompt; the exact value is always among the wrong options.
- **Average and median.** Every data set has a whole-number average; the median of an even-sized set is always a whole number.
- **Word problems.** 11 templates (2 and 3 steps), drawn from seeded numbers; the answer is recomputed independently in the tests; the partial results are the wrong options.
- **Display.** Numbers of four digits or more get a thousands separator in expressions, options and sentences; expressions are LTR (`MathText`); Roman numerals use a serif face. No fractions or decimals appear in this part (no ASCII fractions).
- **Scene / QuestionView for later wiring (exam composer).** All activities use the shared `TrainingActivityScreen` with the module's own `Grade5QuestionView` (`src/grade5/numbers/QuestionView.tsx`). Payload type `G5Payload` (`types.ts`): `promptKey`, `math`, `visual` (none, chips, divLayout, groups, digital), `response` (choice or entry) and `optionStyle`.

## Ranges and levels

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| `g5Mul10` / `g5Div10` | x / : 10, 100 on numbers up to 999 | + 1,000, numbers with zeros up to 99,999, missing factor | + 10,000 and 1,000,000, results up to 9,999,999,999 |
| `g5MulWhole` | 3 x 40, 300 x 40 (single digits plus zeros) | two-digit parts: 1,200 x 40 | three-digit parts, up to 40,000 x 50 |
| `g5DivEquiv` | 3,400 : 34 = 100 so 3,400 : 340 | divisor 12-999 | shift of 1-3 zeros, divisor up to 9,999 |
| `g5DivOne` | 3-digit / 1-digit, exact | with remainder (asks the remainder sometimes), typed | 4-digit, zeros inside the quotient |
| `g5DivTwo` | divisor 11-19 | divisor 12-49, remainder, typed | divisor up to 99 and whole tens |
| `g5DivCheck` | which check / missing quotient | + is the result right | two-digit divisors |
| `g5OrderEval` | 2 operations, no brackets | 2 operations, tens/hundreds/thousands, typed | 3 operations with brackets |
| `g5OrderFirst` / `g5OrderSigns` / `g5OrderParens` | small numbers | tens to thousands | thousands to ten thousands, all four operations |
| `g5PrimeKind` | 2-30 | 2-100 and the number 1 | 20-200, odd composites |
| `g5Factorization` / `g5FactorSet` | numbers up to 60 | up to 200 | up to 1,200 |
| `g5FactorCount` | up to 24 | up to 60 | up to 100, typed |
| `g5Mean` / `g5MeanMissing` / `g5MeanPick` | 3-4 numbers up to 20 | 4-5 numbers up to 100 | 5-7 numbers up to 1,000 |
| `g5Median` | ordered, odd count | unordered, 4, 5 or 7 numbers | 4-7 numbers, mean of the two middle ones |
| `g5BigPlace` | 6-7 digits | 7-8 digits, "how many thousands" | 8-9 digits, missing part |
| `g5BigCompare` | 6-7 digits, sign and largest | + missing digit | 8-9 digits with equal leading digits |
| `g5BigRound` | to a thousand or ten thousand | ten/hundred thousand, halves | up to a million, typed |
| `g5Estimate` | + and - by first digit | + 1-digit multiplier | x of large numbers, typed |
| `g5RomanRead` / `Write` | 2-39 | 40-399 | 400-3,999 (typed read) |
| `g5RomanCalc` | + - up to 39 | + - x up to 399 | + - x : up to 3,999 |
| `g5RomanSeq` | step 2-5, up to 39 | step 5-50 | step 50-500 |
| `g5TimeDuration` | up to 90 minutes, multiples of 5 | up to 4 hours crossing an hour | up to 13 hours, typed |
| `g5TimeAfter` | + up to 55 minutes in fives | + or - up to 3 hours | up to 7 hours |
| `g5Clock24` | 12-hour to 24-hour | both directions, typed | any minutes |
| `g5Words` | 2 steps, small numbers | 2-3 steps, 3-digit numbers | 3 steps, large numbers |

## Evidence

- Engines: `src/grade5/numbers/*.ts` with an `assertSound...` checker for each generator; tests `__tests__/engines.test.ts` (fixed seeds, ranges, distinct options, graded entries, independent parser for exercises, Roman round trip 1-3,999, independent recomputation of word problems) and `__tests__/registry.test.ts` (registration, licensing, picker, he/en key parity and placeholders, no hard-coded Hebrew).
- End to end: `e2e/grade5Numbers.spec.ts` (full practice of every activity, two typed-answer runs, 390 px no-overflow and 44 px targets at all three levels of every activity).

## Shared files touched (one-line additive, for the coordinator)

- `src/data/topics.ts`: `import { grade5NumbersTopicGames, grade5NumbersTopics } from '../grade5/numbers/registry';`, `...grade5NumbersTopics,` (after `...grade3ATopics,`), `...grade5NumbersTopicGames,` (after `...grade3ATopicGames,`).
- `src/training/registry.ts`: `import { grade5NumbersActivities } from '../grade5/numbers/registry';`, `...(grade5NumbersActivities as TrainingActivityDefinition<unknown>[]),` (after the grade3A line).
- `src/routes/primaryRoutes.tsx`: `import { grade5NumbersRoutes } from '../grade5/numbers/routes';`, `...grade5NumbersRoutes(),` (after `...grade3ARoutes(),`).
- `src/pages/topicMotifs.tsx`: `import { grade5NumbersTopicMotifs } from '../grade5/numbers/registry';`, `...grade5NumbersTopicMotifs,` (after `...grade3ATopicMotifs,`).
- Enabling Grade 5: nothing else is needed. `src/data/grades.ts` already lists grade 5 and enables a grade as soon as it has a topic with a playable activity (`gradeHasContent`), and `grades.5` ("כיתה ה'") exists in the translations. The fractions agent adding its own grade-5 topics does not conflict.

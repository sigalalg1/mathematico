# Grade 7 Signed Numbers — G7A-05 coverage (powers and square roots)

Branch `feature/g7a-05-powers-roots`. The "Generated families" tables are produced from the real generators (one representative question per family and tier, seed 7). Status values: FULLY COVERED / PARTIALLY COVERED / NOT COVERED / UNVERIFIED. Source PDFs: source unavailable.

Abbreviations. `powers` = `src/signedNumbers/units/powersQuestions.ts`, `roots` = `rootsQuestions.ts`. Validators: SOUND = `assertQuestionIsSound` over 120 seeds per family and tier; GRADE = canonical answer accepted, every trap rejected with its own message key; FLOAT = independent floating-point evaluation; brute force = exact enumeration in the test. Tests: `U` = `src/signedNumbers/__tests__/powersRootsUnits.test.ts`, `N` = `powersRootsEngine.test.ts`, `P` = `src/pages/__tests__/SignedPowersRootsPages.test.tsx`, `L` = `src/components/signedNumbers/lessons/__tests__/PowersRootsLessons.test.tsx`, `X` = `e2e/powersRoots.spec.ts`, `E` = `exprEngine.test.ts`.

## Routes (under `/grade/7/signed-numbers`)
| Route | What |
| --- | --- |
| `/powers-lesson`, `/powers` | Powers lesson (6 steps) and practice |
| `/square-roots-lesson`, `/square-roots` | Square-roots lesson (6 steps) and practice |

Routing decision: powers and roots are two new sections (10 and 11) of the Signed Numbers topic page, not separate topics, so they sit with the other lessons and practice built on the shared typed-expression engine. Registered in `src/training/registry.ts` (ids `signedPowers`, `signedRoots`), `src/data/games.ts`, `src/App.tsx`; copy in `signedFoundation.powers.json` and `signedFoundation.roots.json` (he and en).

## Requirement matrix
| Requirement | Topic | Family / component | Tier | Implementation | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Topics "חזקות" and "שורש ריבועי", each with a short interactive lesson and practice | lesson + practice | `PowersLesson` (6 steps), `RootsLesson` (6 steps) | n/a | `lessons/PowersRootsLessons.tsx` | n/a | L, X | FULLY COVERED |
| Three tiers, 5/10/20 questions, fluency restricted to direct-answer families | practice | all | basic to advanced | `defineSignedActivity` in `powers`, `roots` | SOUND | U, P, X | FULLY COVERED |
| Hebrew RTL, English LTR, mobile first | all | lessons and practice | n/a | he fragments wrap maths in left-to-right isolates; `superscripts()` renders exponents | n/a | P, X (360 and 1280 px), screenshots | FULLY COVERED |
| Typed AST, parser, evaluator, ExprView and solver extended for powers and roots | engine | pow, sqrt nodes | n/a | `exprTree.ts`, `exprSolver.ts`, `ExprView.tsx`, `MathExpr.tsx` | FLOAT | N, E | FULLY COVERED |
| Precedence: powers before × ÷ before + − | engine + practice | powerOrder, powerNextOp, powerStepSolve, powerFractionBar | intermediate, advanced | `exprTree`, `powers` | FLOAT, GRADE | N, U | FULLY COVERED |
| Unary minus versus negative base, −2²+3×(−2) = −10 | engine + practice | negVsBase, evalNegBase, lesson bracket step, lesson order step | basic to advanced | `exprTree` parser (`-3^2` is the opposite of `3^2`) | GRADE | N, L, U | FULLY COVERED |
| Bounded natural exponents (1 to 12, results within 10^7) | engine | powRational, pw | n/a | `rational.ts` (null on overflow), UNDEFINED(overflow) | n/a | N | FULLY COVERED |
| Exponent 0 and negative exponents | engine | not offered | n/a | The parser rejects `2^0` and `2^-1`; spec scope is natural exponents | n/a | N | NOT COVERED (deliberate exclusion, see deferred items) |
| Radical bar groups its whole radicand | engine + lesson + practice | radicalBar, mixedExpr, lesson bar step | intermediate, advanced | `exprTree` parser, `MathExpr`/`ExprView` bar drawing | FLOAT | N, U, L | FULLY COVERED |
| Principal (non-negative) root | practice | principalChoice, rootOfSquare, squareEquation | basic to advanced | `roots` | GRADE, brute force | U | FULLY COVERED |
| Exact perfect-square detection on numerator and denominator; no rounding | engine + practice | rationalRoot, bounds, compareRoots | intermediate, advanced | `rational.ts` sqrtExact, compare by squaring | brute force, float cross-check | N, U | FULLY COVERED |
| Invalid radicand gives an explicit undefined state (no eval) | engine + practice | rootUndefined, impossible, claimVerdict, lesson negative step | advanced | UNDEFINED reasons: negativeRadicand, notExact, overflow, divisionByZero | GRADE | N, U, L | FULLY COVERED |
| Practice families listed in the brief (powers and roots) | practice | see generated tables below | all | `powers`, `roots` | SOUND, GRADE | U (family presence test) | FULLY COVERED |
| Independent brute-force checks of solution sets | tests | missingBase, squareEquation, solutionCount, constructPower, integersBetween, bounds, compareRoots, reverseRoot, missingExponent | n/a | test code shares no logic with the generators | ENUM | U | FULLY COVERED |
| Source PDFs | n/a | n/a | n/a | The source PDFs were not available to this work | n/a | n/a | UNVERIFIED (source unavailable) |

## Generated families

### Powers

| Tier | Family | Fluency | Response | Prompt (en) | Expression | Canonical answer |
| --- | --- | --- | --- | --- | --- | --- |
| basic | readPower |  | choice | Which number is the exponent in {{expr}}? | 2^3 | 3 |
| basic | toPower |  | choice | Write the product as a power. | 2 × 2 × 2 | 2^3 |
| basic | expandPower |  | choice | Write the power as a product. | 2^3 | 2 × 2 × 2 |
| basic | squareArea |  | numeric | A square has a side of {{side}} cm. What is its area, in square cm? |  | 4 |
| basic | evalNatural | yes | numeric | Calculate the value. | 2^2 | 4 |
| basic | evalNegBase | yes | numeric | Calculate the value. | (−2)^2 | 4 |
| basic | negVsBase | yes | numeric | Calculate the value. | −2^2 | -4 |
| basic | powerNextOp |  | pickOp | Which operation is done first? Tap it. | 2^2 + 2^2 | 2² / 2² |
| intermediate | toPower |  | choice | Write the product as a power. | (−2) × (−2) × (−2) × (−2) × (−2) | (−2)^5 |
| intermediate | evalNatural | yes | numeric | Calculate the value. | 2^2 | 4 |
| intermediate | evalFraction |  | numeric | Calculate the value. | (1/2)^3 | 1/8 |
| intermediate | evalDecimal |  | numeric | Calculate the value. | (0.1)^2 | 0.01 |
| intermediate | zeroOne |  | numeric | Calculate the value. | 0^2 | 0 |
| intermediate | parity |  | choice | Without calculating the value: what is its sign? | −2^7 | negative |
| intermediate | negVsBase | yes | numeric | Calculate the value. | −9^2 | -81 |
| intermediate | compareBase |  | choice | Without calculating, if you can: put <, = or > in the box. | 2^6  □  2^4 | > |
| intermediate | missingBase |  | set | Find all the integers x that make this true: {{eq}}. If there is no such integer, choose "no solution". | x^2 = 144 | −12 , 12 |
| intermediate | missingExponent |  | numeric | Which natural number (1, 2, 3, ...) goes in the box? | 2^□ = 4 | 2 |
| intermediate | erroneousExpansion |  | choice | Which equality is wrong? |  | (−6)^3 = 6 × 6 × 6 |
| intermediate | constructPower |  | open | Find integers a and b such that {{first}} and {{second}}. Any correct numbers are accepted. | a^6 = 64 / b^3 = 64 | a = 2, b = 4 |
| intermediate | solutionCount |  | choice | How many integers x make this true: {{eq}}? | x^2 = 2 | zero |
| intermediate | contextGrowth |  | numeric | A bacterium splits in two every hour. At the start there is 1 bacterium. How many bacteria are there after {{n}} hours? |  | 8 |
| intermediate | areaScale |  | numeric | A square has a side of {{side}} cm and an area of {{area}} sq. cm. The side becomes {{factor}} times as long. What is the area of the new square, in sq. cm? |  | 16 |
| intermediate | powerOrder |  | numeric | Calculate the value of the expression. Powers come before multiplication and division. | −2^2 + 6 × (−4) | -28 |
| intermediate | powerNextOp |  | pickOp | Which operation is done first? Tap it. | 2^2 + 2^2 | 2² / 2² |
| intermediate | powerStepSolve |  | solve | Solve step by step: tap the next operation and type its result. | −2^2 + 6 × (−4) | -28 |
| advanced | compareBase |  | choice | Without calculating, if you can: put <, = or > in the box. | 2^6  □  2^4 | > |
| advanced | missingBase |  | set | Find all the rational numbers x that make this true: {{eq}}. If there is no such number, choose "no solution". | x^4 = 81/256 | −3/4 , 3/4 |
| advanced | solutionCount |  | choice | How many integers x make this true: {{eq}}? | x^2 = 2 | zero |
| advanced | constructPower |  | open | Find integers a and b such that {{first}} and {{second}}. Any correct numbers are accepted. | a^6 = 64 / b^3 = 64 | a = 2, b = 4 |
| advanced | erroneousExpansion |  | choice | Which equality is wrong? |  | (−6)^3 = 6 × 6 × 6 |
| advanced | errorDiagnose |  | choice | A student wrote {{eq}}. What idea led to this mistake? | 3^5 = 15 | multiplied |
| advanced | statement |  | choice | Given: {{givens}}. Is the statement always true, sometimes true, or never true? | x^2 > x | always |
| advanced | counterexample |  | open | Find numbers that make the statement false (a counterexample). | x^2 > x | x = 0 |
| advanced | inferSign |  | choice | Given: {{facts}}. What can we say about the sign of {{expr}}? |  | negative |
| advanced | growthKind |  | choice | What kind of growth is this: adding the same number every time, or multiplying by the same number every time? | 1 , 6 , 11 , 16 , 21 , … | additive |
| advanced | growthCompare |  | choice | Plan A: every day the amount is multiplied by {{base}}, starting from 1. Plan B: every day {{step}} is added, starting from 0. After {{n}} days, put <, = or > in the box to compare plan A with plan B. | 2^6  □  2 × 6 | > |
| advanced | powerOrder |  | numeric | Calculate the value of the expression. Powers come before multiplication and division. | −2^2 + 6 × (−4) | -28 |
| advanced | powerStepSolve |  | solve | Calculate the value of the expression. You may use the step-by-step solver. | −2^2 + 6 × (−4) | -28 |
| advanced | powerFractionBar |  | solve | Calculate the value. The fraction bar works like brackets around the top and around the bottom. | (4^2 + 2^2) ÷ (1 + 1) | 10 |

### Square roots

| Tier | Family | Fluency | Response | Prompt (en) | Expression | Canonical answer |
| --- | --- | --- | --- | --- | --- | --- |
| basic | squareSide | yes | numeric | A square has an area of {{area}} sq. cm. How long is its side, in cm? |  | 2 |
| basic | perfectRoot | yes | numeric | Calculate the value. | √(0) | 0 |
| basic | principalChoice |  | choice | What is the value of the square root? | √(9) | 3 |
| basic | whichPerfectSquare |  | choice | Which of these numbers is a perfect square (the square of a whole number)? |  | 16 |
| basic | rootNextOp |  | pickOp | Which operation is done first? Tap it. | 5 × √(25 − 9) | 25 − 9 |
| intermediate | perfectRoot | yes | numeric | Calculate the value. | √(0) | 0 |
| intermediate | rationalRoot | yes | numeric | Calculate the value. | √(0.01) | 0.1 |
| intermediate | bounds |  | choice | Between which two consecutive integers is this root? | √(3) | (1 , 2) |
| intermediate | compareRoots |  | choice | Put <, = or > in the box. Compare exactly, without rounding. | √(14)  □  4 | < |
| intermediate | reverseRoot |  | numeric | Which number goes in the box? | √(□) = 2 | 4 |
| intermediate | radicalBar |  | numeric | Calculate the value. Notice what the root bar covers. | √(9 + 16) | 5 |
| intermediate | squareContext |  | numeric | A square garden has an area of {{area}} sq. m. A fence goes all around it. How long is the fence, in m? |  | 8 |
| intermediate | rootOfSquare |  | numeric | Calculate the value. | √((−2)^2) | 2 |
| intermediate | squareEquation |  | set | Find all the integers x that make this true: {{eq}}. If there is no such integer, choose "no solution". | x^2 = 4 | −2 , 2 |
| intermediate | mixedExpr |  | numeric | Calculate the value. Everything under the root bar is calculated first. | √(9 + 16) + 6 | 11 |
| intermediate | rootStepSolve |  | solve | Solve step by step: tap the next operation and type its result. | √(9 + 16) + 6 | 11 |
| intermediate | rootNextOp |  | pickOp | Which operation is done first? Tap it. | 5 × √(25 − 9) | 25 − 9 |
| intermediate | principalChoice |  | choice | What is the value of the square root? | √(9) | 3 |
| advanced | bounds |  | choice | Between which two consecutive integers is this root? | √(7.5) | (2 , 3) |
| advanced | compareRoots |  | choice | Put <, = or > in the box. Compare exactly, without rounding. | √(14)  □  4 | < |
| advanced | reverseRoot |  | numeric | Which number goes in the box? | √(□) = 1/2 | 1/4 |
| advanced | rootUndefined |  | solve | Solve step by step. If a step is not allowed, say so: the expression is undefined. | √(81) × √(2 − 6^2) | undefined |
| advanced | impossible |  | choice | Which expression has no value among the real numbers? |  | √(4 − 6) |
| advanced | claimVerdict |  | choice | Is the statement true, false, or does it have no value (a root of a negative number)? | (√(4))^2 = 4 | true |
| advanced | errorDiagnose |  | choice | A student wrote {{eq}}. What idea led to this mistake? | √(9 + 16) = 3 + 4 = 7 | splitSum |
| advanced | counterexample |  | open | Find two positive perfect squares a and b for which this statement is false. Any correct pair is accepted. | √(a + b) = √(a) + √(b) | a = 9, b = 16 |
| advanced | integersBetween |  | numeric | How many whole numbers n (0, 1, 2, ...) satisfy the inequality? Compare the numbers under the roots with the squares of whole numbers. | √(2) < n < √(18) | 3 |
| advanced | compareRootsPowers |  | choice | Put <, = or > in the box. | √(0.64)  □  (0.8)^2 | > |
| advanced | mixedExpr |  | numeric | Calculate the value. Everything under the root bar is calculated first. | √(9 + 16) + 6 | 11 |
| advanced | rootStepSolve |  | solve | Calculate the value of the expression. You may use the step-by-step solver. | √(9 + 16) + 6 | 11 |
| advanced | radicalBar |  | numeric | Calculate the value. Notice what the root bar covers. | √(9 + 16) | 5 |

## Deferred and assumptions
- Exponent zero and negative exponents are excluded: the unit covers natural exponents 1 to 12 with results bounded at 10^7 (an explicit overflow state beyond that).
- Roots are exact only: a non-perfect square is compared or bounded by squaring, never rounded or shown as a decimal.
- Higher roots (cube roots) and simplifying radicals such as √12 = 2√3 are out of scope.
- The counterexample family for √(a+b) = √a + √b is an open response with domain "perfect square", so any valid pair is accepted.
- The source PDFs were not available, so wording and difficulty were derived from the written spec only (source unavailable).
- Visual checks used Playwright screenshots at 360 px and 1280 px in Hebrew and English; bidi was verified by reading the screenshots, not by an automated test.

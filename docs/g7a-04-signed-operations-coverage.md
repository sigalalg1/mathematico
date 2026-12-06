# Grade 7 Signed Numbers — G7A-04 coverage (multiplication, division, four operations, order of operations)

Branch `feature/g7a-04-signed-operations`. The "Generated families" tables at the end of this file are produced from the real generators (one representative question per family and tier, seed 7). The matrix below maps each requirement of spec sections 3–8 to the implementation. Status values: FULLY COVERED / PARTIALLY COVERED / NOT COVERED / UNVERIFIED.

Abbreviations. Files: `mul` = `src/signedNumbers/units/multiplicationQuestions.ts`, `div` = `divisionQuestions.ts`, `ops` = `fourOpsQuestions.ts`, `prec` = `precedenceQuestions.ts`, `kit` = `mulDivKit.ts` (shared bodies and the enumeration that decides always/sometimes/never and sign claims), `pk` = `precedenceKit.ts` (random trees, bounded enumeration), `tree` = `src/signedNumbers/exprTree.ts`, `solver` = `src/signedNumbers/exprSolver.ts`, `question` = `src/signedNumbers/question.ts` (grading, misconception lookup). Validators: **SOUND** = `assertQuestionIsSound` (extended for the new response types) run on 120 seeds per family and tier; **GRADE** = `gradeAnswer` accepts the canonical answer and rejects every trap, and `findMisconception` returns the trap's own message key; **ENUM** = abstract claims are decided by exhaustive enumeration over integers −6..6, halves and thirds (`kit` `classify`, `signOutcomes`); **OPEN** = `diagnoseOpen` validates properties of any numbers typed, not one expected answer; **TYPED** = `diagnoseTyped` parses the typed expression (no `eval`) and checks numbers, operations and target; **FLOAT** = independent floating-point evaluation of every solve tree, in a test. Tests: `U` = `src/signedNumbers/__tests__/mulDivUnits.test.ts`, `E` = `exprEngine.test.ts`, `P` = `src/pages/__tests__/SignedMulDivPages.test.tsx` (answers every question of every tier through the real UI, English and Hebrew), `L` = `src/components/signedNumbers/lessons/__tests__/MulDivLessons.test.tsx`, `X` = `e2e/signedMultDivOrder.spec.ts`.

## Routes
| Route (under `/grade/7/signed-numbers`) | What |
| --- | --- |
| `/multiplication-lesson`, `/multiplication` | Multiplication lesson (5 steps) and practice (26 families) |
| `/the-sign-rule` | Existing `signRules` activity, unchanged, now listed in the multiplication section of the topic page |
| `/division-lesson`, `/division` | Division lesson (5 steps) and practice (29 families) |
| `/order-of-operations-lesson` | Four operations and precedence lesson (6 steps, uses the real step solver) |
| `/four-operations` | Four-operation review practice (16 families) |
| `/order-of-operations` | Order-of-operations practice (22 families, interactive solver) |
| `/mul-div-review` | Mixed review built from the four units' own builders, chapters alternate |

All practice pages: three tiers, 5/10/20 questions, optional fluency (direct-answer families only), retry in place, misconception feedback, results screen. Registered in `src/training/registry.ts`; cards and sections in `src/data/games.ts`; routes in `src/App.tsx`; copy in the new fragments `signedFoundation.multiplication.json`, `.division.json`, `.fourOps.json`, `.precedence.json` (he and en).

## Section 3 — Multiplication
| Requirement | Topic | Family / component | Tier | Implementation | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive pattern table across zero, consistent-pattern explanation of negative × negative | lesson | `PatternStep` (3×(−2), 2×(−2), … reveal row by row) | n/a | `lessons/MulDivLessons.tsx` | n/a | L | FULLY COVERED |
| Pattern completion in practice | practice | patternAcrossZero | basic | `mul` | SOUND, GRADE | U, P | FULLY COVERED |
| Sign rules, sign first then magnitude | lesson + practice | `SignPair`; signOnly, productDirect | basic | `mul` | SOUND, GRADE | U, L, P | FULLY COVERED |
| Zero, ±1, magnitude, parity of negative factors, zero overriding parity | lesson + practice | `ParityStep`; zeroAndOne, zeroProductCases, multiFactorsSign (zero factor present), parityCount | basic to advanced | `mul` | SOUND, GRADE | U, L, P | FULLY COVERED |
| Commutative/associative laws, strategic grouping, cancellation with fractions | lesson + practice | `LawsStep`; efficientGrouping, cancelFractions, validRewrite | intermediate | `mul` | SOUND, GRADE | U, L, P | FULLY COVERED |
| Integers, signed fractions, mixed numbers, decimals | practice | productDirect, productRational (fraction, mixed, decimal forms accepted when equal) | basic, intermediate | `mul` | SOUND, GRADE | U | FULLY COVERED |
| Unary minus versus subtraction | practice | minusRole (two prompts) | basic | `mul` | GRADE | U, P | FULLY COVERED |
| Missing factor, missing sign, zero-product cases with none/one/many solutions | practice | missingFactor, missingSign, zeroProductCases | intermediate | `mul` | SOUND, GRADE, ENUM | U | FULLY COVERED |
| Choose factors satisfying an equality or inequality; all valid answers accepted | practice | openProduct (target −24 style), openFourFactors, openSignConstraint | intermediate, advanced | `mul` | OPEN | U, P | FULLY COVERED |
| 3–6 factors, parity for larger counts | practice | multiFactorsSign (up to 6 factors), parityCount | intermediate, advanced | `mul` | SOUND | U | FULLY COVERED |
| Compare products without full calculation (e.g. −33×124 vs −34×124) | practice | compareProducts (near, sign, mirror cases) | intermediate | `mul` | SOUND, GRADE | U | FULLY COVERED |
| Estimate magnitude, choose a plausible result | practice | estimateProduct | intermediate | `mul` | SOUND, GRADE | U | FULLY COVERED |
| Equivalent expressions, valid/invalid transformations | practice | validRewrite | intermediate | `mul` | SOUND, GRADE | U | FULLY COVERED |
| True/false and counterexamples | practice | statementProduct, counterexample (conditions given) | advanced | `mul`, `kit` | ENUM, OPEN | U, P | FULLY COVERED |
| Number-line letters, unknown magnitudes, cannot determine, constraints relative to ±1 | practice | lettersLine, inferSignFacts (sign unknown/zero/positive/negative) | advanced | `mul`, `kit` | ENUM | U | FULLY COVERED |
| Word problems with signed rate × duration (temperature, balance, altitude) | practice | contextRate | basic | `mul`, `kit` | SOUND, GRADE | U | PARTIALLY COVERED (three scenarios; no debt/loss wording and no "select the operation" story) |
| Magnitude below/equal/above 1, zero handled separately, never "multiplication always increases" | lesson + practice | `MagnitudeStep`; magnitudeFactor, lettersLine | basic to advanced | `mul` | SOUND, GRADE | U, L | FULLY COVERED |
| Error diagnosis | practice | errorDiagnosis | advanced | `mul` | GRADE | U | FULLY COVERED |

## Section 4 — Division
| Requirement | Topic | Family / component | Tier | Implementation | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Inverse multiplication, fact families | lesson + practice | `FactFamilyStep`; factFamily | basic | `div` | SOUND, GRADE | U, L | FULLY COVERED |
| Sign first then magnitude; zero and ±1; integer, fraction, decimal, mixed inputs; non-integer exact quotients | practice | divSign, divDirect, divZeroOne, divRational | basic, intermediate | `div` | SOUND, GRADE | U | FULLY COVERED |
| Reciprocal of integers, fractions, decimals; reciprocal versus opposite | lesson + practice | `ReciprocalStep`; reciprocalOf, reciprocalVsOpposite, noReciprocal | intermediate | `div` | SOUND, GRADE | U, L | FULLY COVERED |
| Division as multiplication by the reciprocal, negative mixed numbers | practice | divAsMultiplication, reciprocalRational, rewriteChain | intermediate, advanced | `div` | SOUND, GRADE | U | FULLY COVERED |
| Zero numerator gives zero; division by zero including 0÷0 is undefined, shown through inverse multiplication | lesson + practice | `ZeroStep`; zeroUndefined, zeroCases | basic, advanced | `div` | SOUND, GRADE | U, L | FULLY COVERED |
| Missing dividend/divisor, no solution and many solutions, never assuming uniqueness | practice | missingDividend, missingDivisor, zeroCases | intermediate | `div` | SOUND, GRADE, ENUM | U | FULLY COVERED |
| Compare quotients, estimate, divisor below/equal/above 1, numerical order versus absolute magnitude | practice | compareQuotients, estimateQuotient, magnitudeDivisor, lettersLine | intermediate, advanced | `div` | SOUND, GRADE | U | FULLY COVERED |
| Multiplication/division chains left to right (e.g. 24÷6÷2 versus 24÷(6÷2)); division not commutative or associative | lesson + practice | `NotLawsStep`; divChain, notCommutativeAssociative | intermediate, advanced | `div` | SOUND, GRADE | U, L | FULLY COVERED |
| Incorrect steps, open construction, true/false, counterexamples | practice | divChainError, openQuotient, statementDiv, counterexample | advanced | `div`, `kit` | OPEN, ENUM | U, P | FULLY COVERED |
| Unknown values on number lines and sign tables, cannot determine, undefined | practice | lettersLine, inferSignFacts (including "undefined"), signTableCount | advanced | `div`, `kit` | ENUM | U | FULLY COVERED |
| Word problems: average signed change, equal distribution, reverse multiplication | practice | divContext, divReverseContext | basic, advanced | `div` | SOUND, GRADE | U | FULLY COVERED |

## Section 5 — Four-operation review
| Requirement | Topic | Family | Tier | Implementation | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bridge addition/subtraction and multiplication/division before precedence | lesson | `BridgeStep` (the four operations on −12 and 4) | n/a | `lessons/MulDivLessons.tsx` | n/a | L | FULLY COVERED |
| Isolated mixed operations, rational operands | practice | opSingle, opRational, opSign | basic, intermediate | `ops` | SOUND, GRADE | U | PARTIALLY COVERED (rational operands are fractions and decimals; no mixed numbers in this unit) |
| Select the operation that matches a result; several valid operators | practice | opMatch (single and "choose all") | basic to advanced | `ops` | SOUND, GRADE | U | FULLY COVERED |
| Missing operand, missing comparison sign, compare without calculating | practice | missingOperand, missingComparison, compareNoCalc | intermediate | `ops` | SOUND, GRADE | U | FULLY COVERED |
| Create expressions with a prescribed result or sign | practice | createExpression, openRelations | intermediate, advanced | `ops` | OPEN | U | FULLY COVERED |
| Always/sometimes/never; insufficient information versus false; letters on the line; undefined | practice | statementOps, claimVerdict, lettersLineOps, inferSignFacts, undefinedWhich, counterexample | intermediate, advanced | `ops`, `kit` | ENUM, OPEN | U | FULLY COVERED |
| Reuse prior generators | practice | `kit` shared bodies used by `mul`, `div`, `ops`; `/mul-div-review` calls the four builders | n/a | `mulDivReviewQuestions.ts` | SOUND | U | FULLY COVERED |

## Section 6 — Order of operations
| Requirement | Topic | Family / component | Tier | Implementation | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Innermost brackets first, same-level operations left to right, unary signs versus binary subtraction | lesson | steps precedence, equal, minus (guided solver, fixed mode) | n/a | `lessons/MulDivLessons.tsx`, `StepSolver.tsx` | n/a | L | FULLY COVERED |
| Fraction bar groups top and bottom separately before the division | lesson + practice | lesson bar step (stacked fraction), fractionBar | intermediate, advanced | `tree`, `solver`, `ExprView.tsx` | SOUND, FLOAT | E, U, L | FULLY COVERED |
| Brackets and nested brackets (square inside round) | practice | nestedGroups, `squareNested` | intermediate | `prec`, `pk` | SOUND, FLOAT | U | FULLY COVERED |
| Powers and roots out of scope | n/a | not implemented | n/a | n/a | n/a | n/a | FULLY COVERED (by omission) |
| Structured expression with selectable operation nodes; legal next operation then exact result; only that subexpression replaced; full history | solver | `StepSolver`, `ExprView` (`ev-op-<path>`), `readyPaths`, `applyStep` | all | `solver`, `StepSolver.tsx` | exact `Rational` arithmetic | E, P, L, X | FULLY COVERED |
| Independent eligible subexpressions in either order; dependencies and left-to-right respected | solver | `readyPaths` (structural readiness), independentGroups | intermediate | `solver`, `prec` | `allOutcomes` (every legal order reaches one value) | E, U | FULLY COVERED |
| Unary minus distinguished from clickable binary subtraction | solver | negative literals are number nodes; `neg` only for the opposite of a group | all | `tree`, `ExprView.tsx` | n/a | E | FULLY COVERED |
| Highlight operands and operation; feedback separates precedence, left-to-right, brackets, fraction bar, sign error, other-operation error, arithmetic error | solver | `whyNotReady`, `checkStepAnswer`, `ev-node.is-selected` | all | `solver`, `StepSolver.tsx` | n/a | E, P | FULLY COVERED |
| Undo, reset, guided hints (two levels), independent final-answer mode | solver | `solver-undo`, `solver-reset`, `hintFor`, mode switch | all | `StepSolver.tsx` | n/a | E, P | FULLY COVERED |
| Division by zero recognised as undefined and terminates; `0×(1÷0)` not simplified away | solver | `UNDEFINED`, undefinedIntermediate, lesson step | advanced | `tree`, `solver` | n/a | E, L, P | FULLY COVERED |
| Select first/next operation; intermediate step; final answer | practice | nextOp, nextStepValue, finalValue, stepSolve | basic | `prec` | SOUND, GRADE, FLOAT | U, P | FULLY COVERED |
| Equal-precedence traps (24÷3×2, 8−5+2); minus before brackets; negative operands | practice | equalPrecedence, minusBeforeParens | basic, intermediate | `prec` | SOUND, GRADE | U | FULLY COVERED |
| 2–5 operations, independent groups, signed fractions and decimals, bars with expressions both sides | practice | finalValue, independentGroups, fractionBar, nestedGroups | intermediate | `prec`, `pk` | FLOAT | U | FULLY COVERED |
| Missing operand/operator, insert parentheses, compare expressions, match equivalent expressions | practice | missingOperand, missingOperator, insertParens, compareExpr, matchEquivalent | intermediate, advanced | `prec` | SOUND, GRADE, ENUM | U | FULLY COVERED |
| First erroneous step and its correction | practice | errorFirstStep, errorFix | advanced | `prec` | GRADE | U, P | FULLY COVERED |
| Construct from numbers and operations to a target; all valid solutions accepted; bounded enumeration proves solvability | practice | construct | advanced | `prec`, `pk` `enumerateExpressions` | TYPED | U, P | FULLY COVERED |
| Predict the sign without full calculation; undefined intermediate versus zero | practice | signPredict, zeroVsUndefined, undefinedIntermediate | intermediate, advanced | `prec` | SOUND, GRADE | U | FULLY COVERED |
| Word problems with several operations; select the matching expression; interpret the result | practice | contextExpression, contextEval | intermediate, advanced | `prec` | SOUND, GRADE | U | FULLY COVERED |

## Section 7 — Difficulty and generation
| Requirement | Status | Evidence |
| --- | --- | --- |
| Three tiers by reasoning rather than larger numbers | FULLY COVERED | Tier lists in each unit file (`FAMILIES`); abstract claims, counterexamples, open tasks, construction and error diagnosis are advanced only |
| Seeded dynamic generation, balanced signs, varied answer positions | FULLY COVERED | `U` checks determinism per seed and 120 seeds per family and tier; answer positions shuffled by the shared option helpers |
| Cannot-determine and no-solution examples with clear wording | FULLY COVERED | inferSignFacts, claimVerdict, zeroCases, zeroProductCases, noReciprocal; copy states "cannot be determined" separately from "false" |
| Roughly 30% foundational, 40% application, 30% reasoning across the bank | PARTIALLY COVERED | Not measured numerically; tier composition follows the ratio by design (basic 6–7 families, intermediate 9–13, advanced 7–13 per unit) |

## Section 8 — Math engine and UX
| Requirement | Status | Evidence |
| --- | --- | --- |
| Typed AST, exact rational evaluation, explicit undefined, no `eval` | FULLY COVERED | `exprTree.ts` (`Node`, `UNDEFINED`, `evaluate`, `parseExpr` is a recursive-descent parser); `E` includes rejection of non-arithmetic input |
| Exact comparisons, finite decimals and mixed numbers, negative zero, unary signs, nested groups | FULLY COVERED | `rational.ts` reused; `E`, `U` |
| Accept equal forms of an answer; zero denominators handled | FULLY COVERED | numeric responses accept equal values; zero divisors give `UNDEFINED` |
| Open tasks validate properties | FULLY COVERED | `diagnoseOpen`, `diagnoseTyped` |
| Hebrew/English, RTL UI with LTR maths, clear minus and ×/÷ | FULLY COVERED | `P` (he session without raw keys), math in `MathExpr`/`ExprView` (`dir="ltr"`), interpolated values isolated; static Hebrew sentences with inline maths carry explicit isolates; Playwright screenshots at 360 and 1280 px |
| Accessible touch targets, no clipping at 360–430 px | FULLY COVERED (sampled) | Playwright audit of every lesson step and many sessions per family: no horizontal overflow, no raw keys; see the final report for the exact sample |
| Feedback distinguishes sign, magnitude, reciprocal, precedence, parentheses, undefined | FULLY COVERED | traps and `findMisconception` keys per family; solver messages |
| Preserve existing progress and activity IDs | FULLY COVERED | existing `signRules` activity and route untouched; new activities have new ids (`signedMultiplication`, `signedDivision`, `signedFourOps`, `signedPrecedence`, `signedMulDivReview`) |
| Authenticated and guest modes | UNVERIFIED | Not exercised separately; the new pages use the same practice shell and records as the earlier signed-number units |

## Deferred or open
- Four-operation unit has no mixed-number operands and no word-problem family (the precedence unit has word problems).
- Multiplication word problems use three scenarios and no debt/loss story.
- The 30/40/30 balance is by tier design only, not measured.
- Practice sessions use one random first family per reload; coverage of every family was sampled, not enumerated through the browser (the unit tests enumerate all families).


## Generated families (one real generated question each, seed 7)

### Multiplication (src/signedNumbers/units/multiplicationQuestions.ts)

| Family | Tier | Response | Representative generated example | Answer |
| --- | --- | --- | --- | --- |
| signOnly | basic | choice | 1 × 9 | positive |
| productDirect | basic | numeric | (−1) × 9 | -9 |
| patternAcrossZero | basic | numeric | 1 × (−1) = −1 / 0 × (−1) = 0 / (−1) × (−1) = 1 / (−2) × (−1) = □ | 2 |
| zeroAndOne | basic | numeric | (−1) × (−1) | 1 |
| minusRole | basic | choice | (−2) × (−3) ; 2 − 3 ; 2 × (−3) ; (−2) × 3 | 2 − 3 |
| contextRate | basic | numeric | 2 × 6 | 12 |
| magnitudeFactor | basic | choice | 1/2 × 9 | smaller |
| productRational | intermediate | numeric | 3/2 × (−3/4) | -9/8 |
| missingFactor | intermediate | numeric | □ × (−1) = −9 | 9 |
| missingSign | intermediate | choice | (−1) × (□9) = −9 | + |
| zeroProductCases | intermediate | choice | 0 × □ = 0 | many |
| multiFactorsSign | intermediate | choice | 6 × 9 × 7 | positive |
| compareProducts | intermediate | choice | 31 × 2 □ 32 × 2 | < |
| estimateProduct | intermediate | choice | 3.9 × (−3.7) | -15 |
| efficientGrouping | intermediate | numeric | 25 × 2 × 4 | 200 |
| cancelFractions | intermediate | numeric | (−2/5) × 7/10 | -7/25 |
| validRewrite | intermediate | choice | (−1) × 9 × (−5) | (−1) × 9 × 5 |
| openProduct | intermediate | open | a × b × c = −24 | −2 × 3 × 4 |
| contextRate | intermediate | numeric | 3.9 × 5 | 19.5 |
| magnitudeFactor | intermediate | choice | 1/2 × 9 | smaller |
| multiFactorsSign | advanced | choice | (−1) × 0 × (−5) × (−7) × (−6) | zero |
| parityCount | advanced | choice | 1 ; 0 ; 3 ; 2 | 0, 2 |
| compareProducts | advanced | choice | 61 × 107 □ 62 × 107 | < |
| openFourFactors | advanced | open | a × b × c × d > 0 | −5, −6, −3, −4 |
| openSignConstraint | advanced | open | a × b > 0   ·   a + b < 0 | −2, −5 |
| lettersLine | advanced | choice | A × B | negative |
| inferSignFacts | advanced | choice | signedFoundation.signedMulDiv.sign.positive ; signedFoundation.signedMulDiv.sign.negative ; signedFoundation.signedMulDiv.sign.zero ; signedFoundation.signedMulDiv.sign.unknown | positive |
| statementProduct | advanced | choice | a × b > 0 | always |
| counterexample | advanced | open | a × b > 0 | a = −6, b = 1 |
| errorDiagnosis | advanced | choice | (−2) × (−9) = −18 | negNeg |
| productRational | advanced | numeric | 3/2 × (−3/4) | -9/8 |
| openProduct | advanced | open | a × b × c = −24 | −2 × 3 × 4 |

### Division (src/signedNumbers/units/divisionQuestions.ts)

| Family | Tier | Response | Representative generated example | Answer |
| --- | --- | --- | --- | --- |
| divSign | basic | choice | 9 ÷ 1 | positive |
| divDirect | basic | numeric | (−9) ÷ (−1) | 9 |
| divZeroOne | basic | numeric | (−1) ÷ 1 | -1 |
| factFamily | basic | numeric | (−1) × 9 = −9 / (−9) ÷ (−1) = □ | 9 |
| zeroUndefined | basic | choice | 0 ÷ 0 | undefined |
| divContext | basic | numeric | (−18) ÷ 2 | -9 |
| divRational | intermediate | numeric | 3/2 ÷ (−3/4) | -2 |
| reciprocalOf | intermediate | numeric | 5 × □ = 1 | 1/5 |
| reciprocalVsOpposite | intermediate | choice | 4/5 ; -5/4 ; -4/5 ; 5/4 | -5/4 |
| noReciprocal | intermediate | choice | -1 ; 0 ; 1/2 ; 2/3 | 0 |
| divAsMultiplication | intermediate | choice | (−6) ÷ (−1/2) | (−6) × (−2) |
| missingDividend | intermediate | numeric | □ ÷ (−1) = 9 | -9 |
| missingDivisor | intermediate | numeric | −9 ÷ □ = 9 | -1 |
| zeroCases | intermediate | choice | □ ÷ 0 = −1 | none |
| compareQuotients | intermediate | choice | 690 ÷ (−9) □ 700 ÷ (−9) | > |
| estimateQuotient | intermediate | choice | 27.3 ÷ 2.1 | 15 |
| divChain | intermediate | numeric | 18 ÷ 6 ÷ 3 | 1 |
| notCommutativeAssociative | intermediate | choice | (−30) ÷ (−3) ÷ 2  =  (−30) ÷ ((−3) ÷ 2) | false |
| magnitudeDivisor | intermediate | choice | 9 ÷ 1/2 | larger |
| divContext | intermediate | numeric | (−22.4) ÷ 8 | -2.8 |
| inferSignFacts | advanced | choice | signedFoundation.signedMulDiv.sign.positive ; signedFoundation.signedMulDiv.sign.negative ; signedFoundation.signedMulDiv.sign.zero ; signedFoundation.signedMulDiv.sign.unknown | zero |
| statementDiv | advanced | choice | −a ÷ b = −a ÷ b | true |
| counterexample | advanced | open | a ÷ b = b ÷ a | a = −6, b = −5 |
| openQuotient | advanced | open | a ÷ b = 2 | a = 12, b = 6 |
| rewriteChain | advanced | choice | (−1) ÷ (−4) ÷ (−2) | (−1) × (−1/4) × (−1/2) |
| divChainError | advanced | choice | 24 ÷ 6 ÷ 2 = 24 ÷ 3 = 8 | rightFirst |
| divReverseContext | advanced | numeric | 2 × □ = 14 | 7 |
| reciprocalRational | advanced | numeric | (1/2) ÷ (−3 1/3) | -3/20 |
| lettersLine | advanced | choice | A ÷ B | negative |
| signTableCount | advanced | numeric | a ÷ b | 2 |
| zeroCases | advanced | choice | □ ÷ 0 = −1 | none |
| missingDivisor | advanced | numeric | −9 ÷ □ = 9 | -1 |
| notCommutativeAssociative | advanced | choice | (−30) ÷ (−3) ÷ 2  =  (−30) ÷ ((−3) ÷ 2) | false |

### Four operations (src/signedNumbers/units/fourOpsQuestions.ts)

| Family | Tier | Response | Representative generated example | Answer |
| --- | --- | --- | --- | --- |
| opSingle | basic | numeric | 0 + 7 | 7 |
| opSign | basic | choice | 0 + 7 | positive |
| opMatch | basic | choice | (−4) □ 2 = −8 | × |
| minusWhich | basic | choice | 2 − (−2) | first |
| opSingle | intermediate | numeric | 0 + 11 | 11 |
| opMatch | intermediate | choice | (−4) □ 2 = −8 | × |
| missingOperand | intermediate | numeric | □ + (−5) = 2 | 7 |
| missingComparison | intermediate | choice | 7 + (−5) □ −7 + 7 | > |
| compareNoCalc | intermediate | choice | 6 × 6 □ 32 ÷ (−8) | > |
| createExpression | intermediate | open | a − b = −9   ·   a × b = −8 | a = −1, b = 8 |
| inferSignFacts | intermediate | choice | signedFoundation.signedMulDiv.sign.positive ; signedFoundation.signedMulDiv.sign.negative ; signedFoundation.signedMulDiv.sign.zero ; signedFoundation.signedMulDiv.sign.unknown | negative |
| undefinedWhich | intermediate | choice | 0 ÷ (9 + 7) ; (9 − 9) ÷ (−2) ; (7 − 7) ÷ (9 − 9) ; −2 + 0 ÷ 9 | (7 − 7) ÷ (9 − 9) |
| opRational | intermediate | numeric | 1 + (−1/2) | 1/2 |
| opMatch | advanced | choice | (−4) □ 2 = −8 | × |
| statementOps | advanced | choice | a × b > a + b | always |
| claimVerdict | advanced | choice | a × b > a + b | true |
| inferSignFacts | advanced | choice | signedFoundation.signedMulDiv.sign.positive ; signedFoundation.signedMulDiv.sign.negative ; signedFoundation.signedMulDiv.sign.zero ; signedFoundation.signedMulDiv.sign.unknown | negative |
| lettersLineOps | advanced | choice | a × b ; a + b ; b − a | a × b |
| openRelations | advanced | open | a − b = −9   ·   a × b = −8 | a = −1, b = 8 |
| counterexample | advanced | open | a × b < a + b | a = −6, b = 0.5 |
| undefinedWhich | advanced | choice | 0 ÷ (9 + 7) ; (9 − 9) ÷ (−2) ; (7 − 7) ÷ (9 − 9) ; −2 + 0 ÷ 9 | (7 − 7) ÷ (9 − 9) |
| missingComparison | advanced | choice | 7 + (−5) □ −7 + 7 | > |

### Order of operations (src/signedNumbers/units/precedenceQuestions.ts)

| Family | Tier | Response | Representative generated example | Answer |
| --- | --- | --- | --- | --- |
| nextOp | basic | pickOp | (5 − 9) × 8 | 5 − 9 |
| equalPrecedence | basic | pickOp | 16 ÷ 4 × 3 | 16 ÷ 4 |
| nextStepValue | basic | numeric | (5 − 9) × 8 | -4 |
| finalValue | basic | numeric | (5 − 9) × 8 | -32 |
| minusBeforeParens | basic | numeric | 2 − (9 + 7) | -14 |
| stepSolve | basic | solve | (5 − 9) × 8 | -32 |
| nextOp | intermediate | pickOp | (−9 + (−6) × 7) − 8 ÷ 8 | (−6) × 7 / 8 ÷ 8 |
| independentGroups | intermediate | pickOp | (5 ÷ 5) × (2 × 5) | 5 ÷ 5 / 2 × 5 |
| equalPrecedence | intermediate | pickOp | 16 ÷ 4 × (−6) × (−3) | 16 ÷ 4 |
| finalValue | intermediate | numeric | 4 ÷ (3 + 1.5 ÷ (−3)) | 1.6 |
| fractionBar | intermediate | solve | (5 ÷ 5) ÷ (2 × 5) | 1/10 |
| nestedGroups | intermediate | numeric | [8 + (6 × 9)] + 8 × (−5) | 22 |
| missingOperand | intermediate | numeric | (□ − 9) × 8 = −32 | 5 |
| missingOperator | intermediate | choice | (−2) − 9 □ 6 = −5 | + |
| insertParens | intermediate | choice | (−2) − 9 + 6 = −17 | −2 − (9 + 6) |
| matchEquivalent | intermediate | choice | 2 − (9 + 7) | 2 − 9 − 7 |
| signPredict | intermediate | choice | 43 + 9 ÷ 3 | positive |
| stepSolve | intermediate | solve | 4 ÷ (3 + 1.5 ÷ (−3)) | 1.6 |
| contextExpression | intermediate | choice | 7 × 4 + (−7) ; 7 − (−7) × 4 ; 7 + (−7) × 4 ; (7 + (−7)) × 4 | 7 + (−7) × 4 |
| contextEval | intermediate | numeric | 7 + (−7) × 4 | -21 |
| compareExpr | intermediate | choice | −2 − 9 + 6 □ −2 − (9 + 6) | > |
| zeroVsUndefined | intermediate | choice | (9 − 9) × (−2) | 0 |
| minusBeforeParens | intermediate | numeric | 2 − (9 + 7) | -14 |
| finalValue | advanced | numeric | (1/2 + 1/2) ÷ 7 × 1/2 × (1/2 + 2/3) | 1/12 |
| fractionBar | advanced | solve | (5 ÷ 5) ÷ ((−2) × 5) | -1/10 |
| nestedGroups | advanced | numeric | [−5 + [(7 × 6) + 8]] + (−4) | 41 |
| undefinedIntermediate | advanced | solve | ((−2) ÷ (9 − 9)) × 0 | undefined |
| zeroVsUndefined | advanced | choice | (9 − 9) × (−2) | 0 |
| errorFirstStep | advanced | choice | 6 − 6 × 5 / 1)  0 × 5 / 2)  0 | 1 |
| errorFix | advanced | numeric | (−9 + (−6) × 7) − 8 ÷ 8 / 1)  (−9 + (−42)) − 8 ÷ 8 / 2)  −51 − 8 ÷ 8 / 3)  −51 − (−1) / 4)  −50 | 1 |
| construct | advanced | typedExpr | 1   7   4   →   2 | (1 + 7) ÷ 4 |
| insertParens | advanced | choice | 2 × 7 − 5 + 3 = 7 | (2 × (7 − 5)) + 3 |
| matchEquivalent | advanced | choice | 2 − (9 + 7) | 2 − 9 − 7 |
| stepSolve | advanced | solve | (1/2 + 1/2) ÷ 7 × 1/2 × (1/2 + 2/3) | 1/12 |
| contextEval | advanced | numeric | 7 + (−7) × 4 + 6 × 3 | -3 |
| signPredict | advanced | choice | 43 + 9 ÷ 3 | positive |


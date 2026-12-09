# Grade 7 Algebra, G7A-06 coverage (variables and algebraic expressions)

Branch `feature/g7a-06-algebraic-expressions`. The "Generated families" tables are produced from the real generators (one representative question per family and tier, seed 7; prompts are the English copy before interpolation). Status values: FULLY COVERED / PARTIALLY COVERED / NOT COVERED / UNVERIFIED. Source PDFs (משתנים וביטויים אלגבריים.pdf, מדריך למורה 14-17.pdf): source unavailable, so exact subchapter boundaries and textbook exercise-by-exercise coverage are UNVERIFIED.

Abbreviations. Engine: `poly.ts` (exact multivariate polynomials), `algParse.ts` (allowlist parser), `algPrint.ts`, `algExpr.ts` (diagnose, witness of difference, equivalence), all in `src/signedNumbers/algebra/`. Generators: `src/signedNumbers/units/alg*Questions.ts` with `algKit.ts`. Tests: `U` = `src/signedNumbers/__tests__/algebraUnits.test.ts` (120 seeds per family and tier, independent brute-force evaluator), `N` = `algebraEngine.test.ts`, `P` = `src/pages/__tests__/AlgebraUnitPages.test.tsx`, `L` = `src/pages/__tests__/AlgebraLessons.test.tsx`, `X` = `e2e/algebraExpressions.spec.ts`. Validators: SOUND = `assertQuestionIsSound`; GRADE = canonical answer accepted and every trap rejected with its own message key; BRUTE = exact enumeration or evaluation written independently in the test.

## Routes (under `/grade/7/algebra`)
| Route | What |
| --- | --- |
| `/variable-meaning-lesson`, `/variable-meaning` | A1 lesson (4 steps) and practice |
| `/words-to-expressions-lesson`, `/words-to-expressions` | A2 lesson and practice |
| `/number-patterns-lesson`, `/number-patterns` | A3 lesson and practice |
| `/substituting-lesson`, `/substituting` | A4 lesson and practice |
| `/equal-expressions-lesson`, `/equal-expressions` | A5 lesson and practice |

Registered in `src/training/registry.ts` (5 new activities), `src/data/games.ts` (10 entries: algVariableLesson/algVariable, algWordsLesson/algWords, algPatternsLesson/algPatternsRules, algSubstituteLesson/algSubstitute, algEqualityLesson/algEquality), `src/App.tsx`. Copy: `src/i18n/locales/{he,en}/fragments/algebraUnit.json`.

## Audit of existing work
Existing Grade 7 algebra activities (including `algebraSubstitution` and the pattern and machine-rule games) were kept untouched with their ids and progress. The new activities are added alongside them (new ids), so nothing is renamed. Status: existing, preserved.

## Requirement matrix
| ID | Existing / new / deferred | Topic | Tier | Implementation | Example | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | new | Variable, constant, coefficient; value changes with x; same letter same value; 3x vs x+3 vs x^3 | all | `algVariableQuestions.ts`, `VariableLesson` (interactive machine, role tagging, three-ways step) | machineOut, roleOf, threeWays, repeatedVar, differentVars | SOUND, GRADE, BRUTE | U, L, P, X | FULLY COVERED |
| A1 | new | Units of quantities, fixed vs changing, allowed values | basic to advanced | unitOf, varOrConst, allowedValue | see table | GRADE | U, P | FULLY COVERED |
| A1 | new | "Operation" as a separate role in the identify-the-part question | basic | roleOf offers variable, constant, coefficient only | n/a | n/a | n/a | PARTIALLY COVERED (deferred) |
| A2 | new | Both directions: words to expression and expression to words | all | `algWordsQuestions.ts`: wordToExpr, exprToWord, phraseType, storyChoice, storyType, machineExpr | "twice the sum of k and 9" gives 2(k + 9) | GRADE, equivalence (not string compare) | U, P, X | FULLY COVERED |
| A2 | new | 5 - x vs x - 5; twice the sum vs sum of twice; order and brackets | intermediate, advanced | order traps with their own feedback keys; lesson order step | see table | GRADE | U, L | FULLY COVERED |
| A2 | new | Context (cost, perimeter, area, number puzzles) and domain constraints (whole non-negative counts) | advanced | storyType, possibleValue | taxi fare, rectangle perimeter | BRUTE | U | FULLY COVERED |
| A2 | new | Accept equivalent forms | all typed | `algExpr` response, mode `equivalent` (exact polynomial normalisation) | 2k+9 and k+k+9 both accepted | exact, never sampling | N, U | FULLY COVERED |
| A3 | new | Growing dot patterns with stage numbers; table; decompose fixed and growing parts | basic to advanced | `algPatternsQuestions.ts`, `AlgFigureView`, `PatternsLesson` | countStage, completeTable, decomposeChoice | SOUND, GRADE | U, L, P | FULLY COVERED |
| A3 | new | Next and distant stage, rule for stage n, reverse stage, compare two patterns, same pattern with two expressions | intermediate, advanced | distantStage, reverseStage, ruleType, comparePatterns, samePattern | 2n+1 from 3, 5, 7 | BRUTE | U | FULLY COVERED |
| A3 | new | Ambiguous finite sequence: any rule that fits is accepted | advanced | anyRule (mode `agreesAt`, maxDegree) | three terms, any polynomial rule of stated degree | exact | N, U | FULLY COVERED |
| A3 | new | Insufficient information vs impossibility | advanced | isThereStage (explicit "none") | see table | GRADE | U | FULLY COVERED |
| A3 | deferred | Stick or matchstick and shape patterns | n/a | only dot figures are drawn | n/a | n/a | n/a | PARTIALLY COVERED (deferred) |
| A4 | new | Substitution with one or two variables, negative values in brackets, every occurrence replaced | all | `algSubstitutionQuestions.ts`, `SubstitutionLesson` | 2x^2 - 3x at x = -2 is 14 | BRUTE | U, L, P, X | FULLY COVERED |
| A4 | new | Fractions, decimals, zero, powers | intermediate | subFraction, subPower, subTwoVars | see table | BRUTE | U | FULLY COVERED |
| A4 | new | Tables, compare outputs, valid input, bounded trial, undefined denominator, context and units | intermediate, advanced | valueTable, compareOutputs, validInput, boundedTrial, undefinedSub, contextSub, constraintInput | see table | BRUTE, GRADE | U | FULLY COVERED |
| A4 | new | Stepwise evaluation highlighted | advanced | subStepSolve (existing step solver) | see table | GRADE | U, P | FULLY COVERED |
| A4 | deferred | Roots in algebraic substitution | n/a | spec says "only if already available"; powers are covered, roots are not wired into the algebra parser | n/a | n/a | n/a | NOT COVERED (deferred) |
| A4 | new | Substitution distinguished from solving equations | all | lesson and prompts (find the value, not solve) | see table | n/a | L | FULLY COVERED |
| A5 | new | Equal for every input vs at one input; one example is not proof | all | `algEqualityQuestions.ts`: oneExampleNotProof, alwaysSometimesNever, counterexample | 3(x+2) = 3x+6 | exact polynomial normalisation | N, U | FULLY COVERED |
| A5 | new | Counterexample feedback names a concrete witness value | advanced | `witnessOfDifference` in `algExpr.ts` | a witness value where the two sides differ is shown | exact | N, U | FULLY COVERED |
| A5 | new | Geometric decomposition, match equivalent, erroneous step, construct equivalent, two students | intermediate, advanced | rectDecomp, matchEquivalent, erroneousStep, constructEquivalent, twoStudents, showFalse | see table | BRUTE, GRADE | U, P | FULLY COVERED |
| A5 | new | Commutative, associative, distributive reasoning at textbook level | all | `EqualityLesson` (structure and distributive steps) | x+x = 2x, x^2 is not 2x | n/a | L | FULLY COVERED |
| A5 | deferred | Higher-degree identities such as (x+3)^2 as a reasoning family | n/a | engine normalises up to degree 8 and the typed answers accept them, but no generator family targets squares of binomials | n/a | n/a | N | PARTIALLY COVERED (deferred) |
| A4 | new (textbook gap, ch. 18 pp. 216-217) | Substitute a COMPOUND expression: given a + b = 3 find 2(a + b), (a + b) : 12, b + a − 10, −a − b; also a − b, ab, a : b as the given | intermediate (positive given, whole answers), advanced (negative given, fractions, powers, reordered and opposite forms) | compoundSub, knownValue, compoundStory (algCompoundQuestions.ts) | a + b = 3: 2(a + b) is 6 | BRUTE: every printed target is re-evaluated at 5 pairs fitting the given | U, P, L, X | FULLY COVERED |
| A2 | new (textbook gap, ch. 17 ex. 37-39, p. 198) | Build an expression from a CONSTRAINT: two numbers with sum 20 are a and 20 − a; 50 seedlings in two beds, 2a + 3(50 − a); consecutive numbers x, x + 1, x + 2 (also even and odd) | intermediate, advanced | constraintOther, constraintChoice, constraintTotal, consecutive (algConstraintQuestions.ts) | sum 20, first a: 20 − a | BRUTE (story counts) + equivalence grading | U, P, L, X | FULLY COVERED |
| A1 | deferred | Textbook ch. 16 ex. 1: classify the parts of an expression as numbers / variables / operations | n/a | not added in this change (priority 3, no natural place that avoids rewriting the A1 role question) | n/a | n/a | n/a | NOT COVERED (deferred) |
| ENG | new | Safe typed parser, explicit variable allowlist, unambiguous implicit multiplication, exact rationals, undefined state, helpful rejection messages | engine | `algParse.ts` problems: empty, syntax, brackets, number, unknownVariable, unsupported, ambiguous, exponent, notExpression, tooLong | `x2` and `(x+1)2` rejected as ambiguous | exact | N | FULLY COVERED |
| ENG | new | Canonical polynomial normalisation, no random sampling | engine | `poly.ts` (MAX_DEGREE 8) | `(x+1)(x-1)` equals `x^2-1` | exact | N | FULLY COVERED |
| ENG | new | Tests: negative substitution, repeated variables, precedence, denominators, equivalent and non-equivalent forms agreeing at one input, pattern indexing, all valid constrained answers | engine + generators | see test files | n/a | BRUTE | N, U | FULLY COVERED |
| PED | new | Short interactive lesson plus practice per topic | all | 5 lessons x 4 steps, `lesson-to-practice` link | n/a | n/a | L, X | FULLY COVERED |
| PED | new | Three tiers, 5/10/20 questions; fluency only for direct-answer families | all | `defineAlgUnit`; fluency families only in A4 (subOne, subNegative, subTwoVars, subPower) | n/a | SOUND | U, P | FULLY COVERED |
| PED | new | Hints and misconception-specific feedback | all | each trap carries its own `algebraUnit.fb.*` or `algebraUnit.trap.*` key | n/a | GRADE | U | FULLY COVERED |
| UX | new | Hebrew RTL with LTR maths, English LTR, mobile first, touch targets | all | maths wrapped in U+2066..U+2069 isolates in he copy; `isolate()` at the view; keys row forced `dir="ltr"` | n/a | screenshots at 360 and 1280 px, he and en | P, X, visual check | FULLY COVERED |
| UX | n/a | Guest and signed-in persistence and results | all | reused `SignedPracticePage` and `TrainingActivityScreen`, not re-implemented | n/a | n/a | P, X | PARTIALLY COVERED (reused framework, signed-in persistence not exercised against a live backend: UNVERIFIED) |
| SRC | n/a | Source PDFs and teacher guide | n/a | not available to this work | n/a | n/a | n/a | UNVERIFIED (source unavailable) |

## Generated families

### A1 Variable meaning

| Tier | Family | Fluency | Response | Prompt (en) | Canonical answer |
| --- | --- | --- | --- | --- | --- |
| basic | roleOf |  | choice | Which part of {{expr}} is the variable (the letter that can change)? | n |
| basic | unitOf |  | choice | A ticket costs {{a}} shekels and {{v}} is the number of tickets. What does {{expr}} stand for? | total |
| basic | machineOut |  | numeric | A number machine gets the input {{x}}. Follow the steps in order. What is the output? | 23 |
| basic | threeWays |  | choice | When x = {{x}}, one of these expressions equals {{value}}. Which one? | x + 4 |
| intermediate | machineOut |  | numeric | A number machine gets the input {{x}}. Follow the steps in order. What is the output? | 19 |
| intermediate | machineRule |  | choice | What expression describes the whole machine? The input is x. | 2x + 9 |
| intermediate | machineReverse |  | choice | The machine gave the output {{out}}. Which input did it get? | 6 |
| intermediate | repeatedVar |  | numeric | x = {{x}} and y = {{y}}. Find the value of the expression. | -1 |
| intermediate | differentVars |  | choice | x + y = {{s}}. Which pair of values fits? (Different letters may have different values.) | x = 1, y = 5 |
| intermediate | roleOf |  | choice | Which part of {{expr}} is the variable (the letter that can change)? | n |
| intermediate | unitOf |  | choice | A ticket costs {{a}} shekels and {{v}} is the number of tickets. What does {{expr}} stand for? | total |
| advanced | errorDiagnose |  | choice | A student says that when x = {{x}}, {{expr}} = {{claimed}}. What idea led to this mistake? | powerAsTimes |
| advanced | allowedValue |  | choice | x is the number of cars in a parking lot that holds at most {{max}} cars. Which value of x makes sense? | 5 |
| advanced | varOrConst |  | choice | A shop charges a fixed delivery fee of 10 shekels plus 5 shekels for each item. Which quantity stays the same whatever you buy? | fixed |
| advanced | threeWays |  | choice | When x = {{x}}, one of these expressions equals {{value}}. Which one? | x^3 |
| advanced | machineReverse |  | choice | The machine gave the output {{out}}. Which input did it get? | 6 |
| advanced | machineRule |  | algExpr | What expression describes the whole machine? The input is x. | 2x+9 |

### A2 Words to expressions

| Tier | Family | Fluency | Response | Prompt (en) | Canonical answer |
| --- | --- | --- | --- | --- | --- |
| basic | wordToExpr |  | choice | Which expression matches “{{phrase}}”? | k + 2 |
| basic | exprToWord |  | choice | Which phrase describes the expression below? | square |
| basic | storyChoice |  | choice | One pen costs {{a}} shekels and n is the number of pens. What expression gives the total price, in shekels? | 2n |
| basic | phraseType |  | algExpr | Write “{{phrase}}” as an expression in {{v}}. | k+2 |
| intermediate | wordToExpr |  | choice | Which expression matches “{{phrase}}”? | 2(k + 9) |
| intermediate | phraseType |  | algExpr | Write “{{phrase}}” as an expression in {{v}}. | 2(k+9) |
| intermediate | storyChoice |  | choice | A taxi ride costs {{a}} shekels for each km plus a fixed fee of {{b}} shekels. The ride is k km. What expression gives the cost, in shekels? | 2k + 9 |
| intermediate | storyType |  | algExpr | A taxi ride costs {{a}} shekels for each km plus a fixed fee of {{b}} shekels. The ride is k km. What expression gives the cost, in shekels? | 2k+9 |
| intermediate | machineExpr |  | algExpr | Write one expression for the whole machine. The input is x. | 2(x+5) |
| advanced | phraseType |  | algExpr | Write “{{phrase}}” as an expression in {{v}}. | k+2 |
| advanced | storyType |  | algExpr | A rectangle is x cm wide and (x + {{a}}) cm long. What expression gives its perimeter, in cm? | 2x+2(x+2) |
| advanced | storyChoice |  | choice | A rectangle is x cm wide and (x + {{a}}) cm long. What expression gives its perimeter, in cm? | 2x + 2(x + 2) |
| advanced | machineExpr |  | algExpr | Write one expression for the whole machine. The input is x. | 4(2x−7) |
| advanced | possibleValue |  | choice | A bike rental costs a fixed {{c}} shekels plus {{r}} shekels for each hour, for at most {{max}} whole hours (n = 0, 1, …, {{max}}). Which total price is possible? | 26 |
| advanced | exprToWord |  | choice | Which phrase describes the expression below? | halfSum |

### A3 Patterns

| Tier | Family | Fluency | Response | Prompt (en) | Canonical answer |
| --- | --- | --- | --- | --- | --- |
| basic | countStage |  | numeric | The pictures show stages {{stages}}. How many dots are in stage {{stage}}? | 6 |
| basic | completeTable |  | cells | The pictures show the first stages, starting at stage {{first}}. Complete the table. | {"s3":"5","s4":"6","s5":"7"} |
| basic | decomposeChoice |  | choice | Look at the growing dots and the fixed dots. Stage numbers start at {{first}}. Which rule gives the number of dots at stage n? | 3n + 3 |
| basic | nextTerm |  | numeric | The sequence goes up by the same amount each time. What is term number {{position}}? (The first term is term 1.) | 17 |
| intermediate | ruleType |  | algExpr | The pictures show stages {{stages}}. Write a rule for the number of dots at stage n. (The first picture is stage {{first}}.) | (n+1)+1 |
| intermediate | distantStage |  | numeric | Stage numbers start at {{first}}. How many dots are in stage {{stage}}? There are too many to draw: use the rule. | 50 |
| intermediate | reverseStage |  | numeric | Stage numbers start at {{first}}. One stage has {{count}} dots. Which stage is it? | 12 |
| intermediate | samePattern |  | choice | Stage numbers start at {{first}}. Two students write rules for the number of dots at stage n: A is {{a}} and B is {{b}}. Which rules match the pattern? | first |
| intermediate | sequenceRule |  | algExpr | A sequence starts {{start}} and goes up by {{d}} each time. Term 1 is {{start}}. Write a rule for term n. | 2n+0 |
| intermediate | completeTable |  | cells | The pictures show the first stages, starting at stage {{first}}. Complete the table. | {"s3":"5","s4":"6","s5":"7"} |
| advanced | nonLinearRule |  | algExpr | The pictures show stages {{stages}}. Write a rule for the number of dots at stage n. (The first picture is stage {{first}}.) | 2(n+1)−1 |
| advanced | anyRule |  | algExpr | A pattern has {{t1}}, {{t2}} and {{t3}} dots at stages 1, 2 and 3. Write any rule in n that gives these three numbers. Any rule that fits is accepted. | −3n + 6 |
| advanced | comparePatterns |  | numeric | Pattern A has {{a}} dots at stage n and pattern B has {{b}} dots. At which stage n does A first have more dots than B? | 4 |
| advanced | isThereStage |  | choice | The number of dots at stage n is given by the rule below (n = 1, 2, 3, …). Is there a stage with exactly {{count}} dots? Choose the stage, or say there is none. | none |
| advanced | samePattern |  | choice | Stage numbers start at {{first}}. Two students write rules for the number of dots at stage n: A is {{a}} and B is {{b}}. Which rules match the pattern? | first |
| advanced | ruleType |  | algExpr | The pictures show stages {{stages}}. Write a rule for the number of dots at stage n. (The first picture is stage {{first}}.) | (n+1)+1 |

### A4 Substitution

| Tier | Family | Fluency | Response | Prompt (en) | Canonical answer |
| --- | --- | --- | --- | --- | --- |
| basic | subOne | yes | numeric | Substitute {{vals}} and find the value of the expression. | 17 |
| basic | subNegative | yes | numeric | Substitute {{vals}} and find the value of the expression. | 3 |
| basic | highlightOcc |  | choice | Substitute {{vals}}. Which line replaces every letter, with the negative value in brackets? | 2 × (−3)^2 − 9 × (−3) |
| basic | valueTable |  | cells | Complete the table: each output is the value of the expression for the input in its row. | {"o0":"9","o1":"11","o2":"13","o3":"15"} |
| intermediate | subTwoVars | yes | numeric | Substitute {{vals}} and find the value of the expression. | -4 |
| intermediate | subPower | yes | numeric | Substitute {{vals}} and find the value of the expression. | 13 |
| intermediate | subFraction |  | numeric | Substitute {{vals}} and find the value of the expression. | 8.5 |
| intermediate | compareOutputs |  | choice | Which input gives the greater output of the expression: x = {{x1}} or x = {{x2}}? | second |
| intermediate | validInput |  | choice | For which of these values of x is the expression undefined? | -1 |
| intermediate | boundedTrial |  | set | Try the whole numbers x from {{lo}} to {{hi}}. For which of them does the expression equal {{target}}? Add all of them, or choose none. | ["2"] |
| intermediate | contextSub |  | numeric | A taxi ride costs {{a}} shekels for each km plus a fixed fee of {{b}} shekels. The expression below is the cost of a ride of k km. What is the cost of a {{k}} km ride, in shekels? | 33 |
| intermediate | valueTable |  | cells | Complete the table: each output is the value of the expression for the input in its row. | {"o0":"5","o1":"7","o2":"9","o3":"11","o4":"13"} |
| advanced | subStepSolve |  | solve | Substitute {{vals}} in {{expr}}, then calculate step by step. | 10 |
| advanced | undefinedSub |  | solve | Substitute {{vals}} in the fraction. Find its value, or say that it is undefined. | 4/3 |
| advanced | errorFind |  | choice | A student substituted {{vals}}. What went wrong in the second line? | oneOccurrence |
| advanced | outputsEqual |  | set | For which whole numbers x from −4 to 4 do {{a}} and {{b}} give the same output? Add all of them, or choose none. | ["0","2"] |
| advanced | constraintInput |  | numeric | A trip costs a fixed {{c}} shekels plus {{r}} shekels for each of n friends (n = 0 to {{max}}). The budget is {{budget}} shekels. What is the largest whole number n you can afford? | 11 |
| advanced | subPower | yes | numeric | Substitute {{vals}} and find the value of the expression. | 25 |
| advanced | compareOutputs |  | choice | Which input gives the greater output of the expression: x = {{x1}} or x = {{x2}}? | second |

### A5 Equality of expressions

| Tier | Family | Fluency | Response | Prompt (en) | Canonical answer |
| --- | --- | --- | --- | --- | --- |
| basic | oneExampleNotProof |  | choice | When x = {{x}}, both {{a}} and {{b}} equal {{v}}. What does this show? | only |
| basic | matchEquivalent |  | choice | Which expression is equal to {{expr}} for every value of x? | 2x + 14 |
| basic | alwaysSometimesNever |  | choice | Is {{a}} = {{b}} true for every value of x, for some values, or for none? | always |
| basic | constructEquivalent |  | algExpr | Write an expression that is equal to {{expr}} for every x, without brackets. | 2x+14 |
| intermediate | matchEquivalent |  | choice | Which expression is equal to {{expr}} for every value of x? | 2x + 14 |
| intermediate | rectDecomp |  | choice | The rectangle is split into two parts. Which expression gives its total area? | 2x + 4 |
| intermediate | constructEquivalent |  | algExpr | Write an expression that is equal to {{expr}} for every x, without brackets. | 2x+14 |
| intermediate | erroneousStep |  | choice | Three of these lines are true for every x. Which line is not? | 5(x − 6) = 5x + 30 |
| intermediate | alwaysSometimesNever |  | choice | Is {{a}} = {{b}} true for every value of x, for some values, or for none? | always |
| intermediate | counterexample |  | open | Find a value of x for which {{a}} and {{b}} are not equal. | ["0"] |
| advanced | constructEquivalent |  | algExpr | Write a different expression that is equal to {{expr}} for every x. | 6x+7 |
| advanced | twoStudents |  | choice | Two students simplify {{expr}}. Student 1 gets {{a}} and student 2 gets {{b}}. Who is right? | second |
| advanced | showFalse |  | choice | Which value of x shows that {{a}} = {{b}} is not always true? | -4 |
| advanced | matchEquivalent |  | choice | Which expression is equal to {{expr}} for every value of x? | 6x + 7 |
| advanced | alwaysSometimesNever |  | choice | Is {{a}} = {{b}} true for every value of x, for some values, or for none? | always |
| advanced | counterexample |  | open | Find a value of x for which {{a}} and {{b}} are not equal. | ["0"] |
| advanced | erroneousStep |  | choice | Three of these lines are true for every x. Which line is not? | 5x − (x − 5) = 6x − 5 |

### Textbook-gap families (compound substitution, constraints)
New copy lives in `algebraUnit.compound.json` and `algebraUnit.constraint.json` (keys `algebraUnit.compound.*`, `algebraUnit.constraint.*`) and uses the book's notation: division with `:` and a raised dot for multiplication where a sign is needed. Typed answers accept `·`, `×`, `*`, `:`, `÷`, `/`. The substitution lesson and the words lesson each got a fifth step (a + b = 3 with four pairs; 50 seedlings).

| Tier | Unit | Family | Response | Notes |
|---|---|---|---|---|
| intermediate, advanced | substitution | compoundSub | numeric | given for a sum, difference, product or quotient; intermediate keeps a positive given and whole answers |
| intermediate, advanced | substitution | knownValue | choice | which expression's value the given fixes; each wrong option names two pairs that fit the given but give different values |
| advanced | substitution | compoundStory | numeric | tickets, pens, boxes: p pairs when the price of a pair is given |
| intermediate, advanced | words | constraintOther | algExpr | other part of a known total, also the difference, product and "k times as great" |
| intermediate | words | constraintChoice | choice | the two-group total, wrong options lose the rest or the brackets |
| advanced | words | constraintTotal | algExpr | p·a + q(N − a) in three stories |
| intermediate, advanced | words | consecutive | algExpr | x, x + 1, x + 2; advanced adds even and odd numbers, anchors 2x and 2x + 1, and the sum of the three |

Terminology: aligned to the book in the terminology-alignment pass (see docs/grade7-terminology-alignment.md): "ביטויים שקולים" became "ביטויים שווים" / "שווי ערך", and the Hebrew UI prints `·` and `:` for multiplication and division (English keeps `×` and `÷`). Still open: the A1 role question uses "מקדם" and "קבוע" (book: numbers, variables, operations).

## Known limitations
- Compound substitution does not cover the book's ex. 71 (comparing two ways to evaluate 7(6x − 3y)) or ex. 72-75 word problems with a quotient of two variables of unlike meaning (a : b teams); the quotient given appears only as a pure `a : b` value.
- The e2e sessions drive numeric, choice, typed and set answers; the table (cells) and step-solver responses are not driven by the new spec.
- Count-type questions (for example distantStage, reverseStage) reuse the shared number-entry keypad, which also shows "/" and "±" keys.
- Counterexample and constructEquivalent grading is exact (polynomial normalisation) within degree 8; an expression outside the supported grammar is rejected with a specific message rather than guessed at.
- Wrong-answer feedback screens and the typed-input preview and error states were exercised in the page tests and e2e but only sampled visually.

# Grade 7 Signed Numbers — G7A-03 coverage (Ch7 addition, Ch8 subtraction, Ch9 abbreviated notation)

Branch `feature/grade7-signed-add-sub-notation`. Generated from the real generators (60 seeds per family per level). `✔ (n)` = declared for that level and n questions generated and passed `assertQuestionIsSound`; `–` = not offered. Every question is graded mathematically (`gradeAnswer`), never by string match; rewriting to abbreviated notation is graded on the ordered signed-term sequence, not only the total.

## Routes
| Route | What |
|---|---|
| `/grade/7/signed-numbers/addition-lesson`, `/addition` | Ch7 lesson (5 steps) and practice |
| `/subtraction-lesson`, `/subtraction` | Ch8 lesson (5 steps) and practice |
| `/abbreviated-notation-lesson`, `/abbreviated-notation` | Ch9 lesson (6 steps) and practice (core + puzzle families) |
| `/add-sub-review` | Mixed review of Ch7–9 (built by the units' own builders, chapters alternate) |
| `/steps-on-the-line` | Preserved legacy number-line activity (`signedAddSub`), id and route unchanged; only its title became "צעדים על ציר המספרים" so it does not clash with the new topic |

All practice pages: three levels, 5/10/20 questions, retry in place, misconception feedback, results screen, optional fluency (timed, direct-answer families only) where marked in the *Fluency* column. Reasoning families have no timer.

## Spec practice families 1–10 → implementation
| # | Spec family | Implemented as | Status |
|---|---|---|---|
| 1 | Match | matchAbbrev, chooseSigns, rewrite/lawChoice (addition), subToAdd, addToSub | FULL |
| 2 | Remove brackets | typeRewrite, directRewrite, rewriteAsAddition, missingBracketSign, correctRewrite | FULL |
| 3 | Evaluate | directSum*, diffDirect/diffRational, chainEval, evalChain, evalAbbrev, groupEval | FULL |
| 4 | Reverse build | buildForm, missingAddend, missingTerm, missingSign | FULL |
| 5 | Fill-in / none / many | fillNumber, fillOpSign, fillCompare, fillSet, fillCount (none/one/many, identities, contradictions) | FULL |
| 6 | Grids / pyramids / paths | gridMini, pyramid, pathForward, pathReverse (uniqueness proven by `solveLinear`) | FULL |
| 7 | Bank to a target | bankEasy, bankMulti, bankZero, signsTarget, signsPossible | FULL |
| 8 | Compare / claims / counterexamples | claimCompare, claimAlways, claimCounter, claimSignError, claimOrder, compareDiffs, inferSign, lettersLine (verdicts via `possibleSigns`, includes "cannot determine") | FULL |
| 9 | Word problems | contextInterpret/Reverse/Change/Initial/Expression, storyExpr/Result/Write/Table/Start | FULL |
| 10 | Mixed review Ch7–9 | `/add-sub-review` | FULL |

Rules a+(+b)→a+b, a+(−b)→a−b, a−(+b)→a−b, a−(−b)→a+b are covered in the lessons and in matchAbbrev/typeRewrite/oppositeStep/missingBracketSign. Out of scope and not implemented: multiplication, division, general precedence, powers, algebraic expansion.

## Family matrix
| Unit | Family | Response | Basic | Intermediate | Advanced | Fluency | Representative generated example |
|---|---|---|---|---|---|---|---|
| Ch7 Addition | lineMove | place | ✔ (60) | – | – |  | `-1+6 → 5` |
| Ch7 Addition | moveDirection | choice | ✔ (60) | – | – |  | `-4+7 → 3` |
| Ch7 Addition | roleOfNumbers | choice | ✔ (60) | – | – |  | `-4+7 = 3 → 7` |
| Ch7 Addition | counterSum | numeric | ✔ (60) | – | – |  | `2+(-4) → -2` |
| Ch7 Addition | zeroPairs | numeric | ✔ (60) | – | – |  | `(see prompt) → 3` |
| Ch7 Addition | ruleChoice | choice | ✔ (60) | – | – |  | `4+(-7) → -3` |
| Ch7 Addition | signDecider | choice | ✔ (60) | – | – |  | `9+(-10) → -10` |
| Ch7 Addition | signOfSum | choice | ✔ (60) | ✔ (60) | – |  | `-6+12 → 6` |
| Ch7 Addition | directSum | numeric | ✔ (60) | ✔ (60) | ✔ (60) | ✔ | `-4+7 → 3` |
| Ch7 Addition | lineMoveParts | place | – | ✔ (60) | – |  | `-0.7+2.3 → 1.6` |
| Ch7 Addition | lineMissingMove | numeric | – | ✔ (60) | – |  | `-3+□=5 → 8` |
| Ch7 Addition | directSumRational | numeric | – | ✔ (60) | ✔ (60) | ✔ | `-4 1/2+2 1/2 → -2` |
| Ch7 Addition | missingAddend | numeric | – | ✔ (60) | ✔ (60) |  | `□+6=13 → 7` |
| Ch7 Addition | missingSign | choice | – | ✔ (60) | – |  | `-6+(□9)=-15 → -` |
| Ch7 Addition | compareSums | choice | – | ✔ (60) | – |  | `9+(-7) □ 9+(-5) → <` |
| Ch7 Addition | multiTerm | numeric | – | ✔ (60) | – |  | `7+(-5)+(-4) → -2` |
| Ch7 Addition | lawChoice | choice | – | ✔ (60) | – |  | `-4+7+(-5) → 7+(-5)+(-4)` |
| Ch7 Addition | lawMissing | numeric | – | ✔ (60) | – |  | `-4+7=7+□ → -4` |
| Ch7 Addition | findCancelPair | choice | – | ✔ (60) | ✔ (60) |  | `1+7+3+5+(-3) → 3, -3` |
| Ch7 Addition | contextMatch | choice | – | ✔ (60) | ✔ (60) |  | `(see prompt) → 10+35` |
| Ch7 Addition | contextResult | numeric | – | ✔ (60) | – |  | `(see prompt) → 45` |
| Ch7 Addition | contextInterpret | choice | – | ✔ (60) | – |  | `(see prompt) → 45` |
| Ch7 Addition | groupedSum | numeric | – | – | ✔ (60) |  | `-6+1+8+5+(-5) → 3` |
| Ch7 Addition | predictSign | choice | – | – | ✔ (60) |  | `A+B → positive` |
| Ch7 Addition | compareReason | choice | – | – | ✔ (60) |  | `A+B □ A → <` |
| Ch7 Addition | alwaysSometimes | choice | – | – | ✔ (60) |  | `(see prompt) → always` |
| Ch7 Addition | openPlaceSum | place | – | – | ✔ (60) |  | `A+B → 3` |
| Ch7 Addition | errorDiagnosis | choice | – | – | ✔ (60) |  | `-6+10 = -4 → smallerSign` |
| Ch7 Addition | contextReverse | numeric | – | – | ✔ (60) |  | `45+□=10 → -35` |
| Ch8 Subtraction | diffDirect | numeric | ✔ (60) | – | – | ✔ | `-4-7 → -11` |
| Ch8 Subtraction | moveDirection | choice | ✔ (60) | – | – |  | `-3-4 → left` |
| Ch8 Subtraction | lineHops | place | ✔ (60) | ✔ (60) | – |  | `-2-4 → -6` |
| Ch8 Subtraction | diffNegSubtrahend | numeric | ✔ (60) | – | – | ✔ | `-7-(-8) → 1` |
| Ch8 Subtraction | subToAdd | choice | ✔ (60) | – | – |  | `-4-8 → -4+(-8)` |
| Ch8 Subtraction | oppositeStep | numeric | ✔ (60) | – | – |  | `-4-8 = -4+□ → -8` |
| Ch8 Subtraction | counterZeroPairs | numeric | ✔ (60) | – | – |  | `-2-4 → -6` |
| Ch8 Subtraction | minusMeanings | choice | ✔ (60) | ✔ (60) | – |  | `-4-(-5) → sign` |
| Ch8 Subtraction | contextChange | numeric | ✔ (60) | ✔ (60) | – |  | `(see prompt) → 90` |
| Ch8 Subtraction | diffRational | numeric | – | ✔ (60) | ✔ (60) |  | `5/3-(-2/3) → 7/3` |
| Ch8 Subtraction | addToSub | choice | – | ✔ (60) | – |  | `-9+7 → -9-(-7)` |
| Ch8 Subtraction | rewriteAsAddition | signs | – | ✔ (60) | – |  | `(+4)-(-3) → 4+3` |
| Ch8 Subtraction | missingTerm | numeric | – | ✔ (60) | ✔ (60) |  | `-4-□ = -12 → 8` |
| Ch8 Subtraction | missingOperation | choice | – | ✔ (60) | – |  | `-4 □ 8 = -12 → -` |
| Ch8 Subtraction | chainEval | numeric | – | ✔ (60) | ✔ (60) |  | `-4-(-7)-(+9) → -6` |
| Ch8 Subtraction | compareDiffs | choice | – | ✔ (60) | ✔ (60) |  | `-3-5 □ -3-6 → >` |
| Ch8 Subtraction | orderMatters | choice | – | ✔ (60) | ✔ (60) |  | `-7-5 □ 5-(-7) → <` |
| Ch8 Subtraction | zeroPairsNeeded | numeric | – | ✔ (60) | – |  | `-2-5 → 5` |
| Ch8 Subtraction | directedVsDistance | numeric | – | ✔ (60) | ✔ (60) |  | `(see prompt) → 8` |
| Ch8 Subtraction | contextExpression | choice | – | ✔ (60) | – |  | `(see prompt) → 40-(-50)` |
| Ch8 Subtraction | missingBracketSign | choice | – | – | ✔ (60) |  | `-7-(□8) = -15 → +` |
| Ch8 Subtraction | chainGrouping | numeric | – | – | ✔ (60) |  | `3-(+4)-(-4)+(-4) → -1` |
| Ch8 Subtraction | invalidRearrange | choice | – | – | ✔ (60) |  | `1+3-5 → 3+5-1` |
| Ch8 Subtraction | inferSign | choice | – | – | ✔ (60) |  | `(see prompt) → negative` |
| Ch8 Subtraction | lettersLine | choice | – | – | ✔ (60) |  | `(see prompt) → A-B` |
| Ch8 Subtraction | errorDiagnosis | choice | – | – | ✔ (60) |  | `-4-8 = -4 → sizes` |
| Ch8 Subtraction | contextInitial | numeric | – | – | ✔ (60) |  | `(see prompt) → -90` |
| Ch9 Notation | matchAbbrev | choice | ✔ (60) | ✔ (60) | ✔ (60) |  | `(+7)+(-8) → 7-8` |
| Ch9 Notation | chooseSigns | signs | ✔ (60) | ✔ (60) | – |  | `(+7)+(-8) → 7-8` |
| Ch9 Notation | typeRewrite | expression | ✔ (60) | ✔ (60) | ✔ (60) |  | `-8+(-5) → -8-5` |
| Ch9 Notation | evalChain | numeric | ✔ (60) | ✔ (60) | ✔ (60) |  | `-8+(-5) = ? → -13` |
| Ch9 Notation | evalAbbrev | numeric | ✔ (60) | ✔ (60) | – |  | `-8-5 = ? → -13` |
| Ch9 Notation | buildForm | build | ✔ (60) | ✔ (60) | ✔ (60) |  | `4+7 → (+4)+(+7)` |
| Ch9 Notation | directRewrite | choice | ✔ (60) | ✔ (60) | – |  | `4+7 → (+4)+(+7)` |
| Ch9 Notation | fillNumber | numeric | ✔ (60) | ✔ (60) | – | ✔ | `□+7=3 → -4` |
| Ch9 Notation | fillOpSign | choice | ✔ (60) | – | – | ✔ | `-4+(□7) = 3 → +` |
| Ch9 Notation | fillCompare | choice | ✔ (60) | – | – | ✔ | `-4-7 □ -3+1 → <` |
| Ch9 Notation | gridMini | cells | ✔ (60) | ✔ (60) | – |  | `(see prompt) → 7, -5` |
| Ch9 Notation | pathForward | cells | ✔ (60) | – | – |  | `(see prompt) → -12, -8` |
| Ch9 Notation | bankEasy | bank | ✔ (60) | – | – |  | `(see prompt) → -5+1 = -4` |
| Ch9 Notation | storyExpr | choice | ✔ (60) | – | – |  | `(see prompt) → 4+8+6` |
| Ch9 Notation | claimCompare | choice | – | ✔ (60) | – |  | `7/2-7 □ 7/2-(-5/2) → <` |
| Ch9 Notation | fillSet | set | – | ✔ (60) | ✔ (60) |  | `n+1 < -3 → -5` |
| Ch9 Notation | pyramid | cells | – | ✔ (60) | ✔ (60) |  | `(see prompt) → 8.8, 2.7, 4.2` |
| Ch9 Notation | pathReverse | cells | – | ✔ (60) | – |  | `(see prompt) → 3, 7, 7/2` |
| Ch9 Notation | bankMulti | bank | – | ✔ (60) | – |  | `(see prompt) → -1-4-6 = -11` |
| Ch9 Notation | signsTarget | signs | – | ✔ (60) | ✔ (60) |  | `(see prompt) → 4-7-8 = -11` |
| Ch9 Notation | storyResult | numeric | – | ✔ (60) | – |  | `(see prompt) → -0.4` |
| Ch9 Notation | storyWrite | expression | – | ✔ (60) | – |  | `(see prompt) → 3.5-2.6-2.1+0.8` |
| Ch9 Notation | storyTable | choice | – | ✔ (60) | – |  | `(see prompt) → 2` |
| Ch9 Notation | firstWrongStep | choice | – | – | ✔ (60) |  | `(-13)-(-8)+(+5)+(+7) → 13+8+5+7 → 1. (-13) → 13` |
| Ch9 Notation | correctRewrite | expression | – | – | ✔ (60) |  | `(-13)-(-8)+(+5)+(+7) → 13+8+5+7 → -13+8+5+7` |
| Ch9 Notation | groupEval | numeric | – | – | ✔ (60) |  | `-3+2+3-5 = ? → -3` |
| Ch9 Notation | fillCount | choice | – | – | ✔ (60) |  | `-6-n = 2 → one` |
| Ch9 Notation | signsPossible | choice | – | – | ✔ (60) |  | `(see prompt) → yes` |
| Ch9 Notation | bankZero | bank | – | – | ✔ (60) |  | `(see prompt) → -2-4+6 = 0` |
| Ch9 Notation | claimAlways | choice | – | – | ✔ (60) |  | `a-b<0 → sometimes` |
| Ch9 Notation | claimCounter | choice | – | – | ✔ (60) |  | `a-b>0 → a=-5, b=-4` |
| Ch9 Notation | claimSignError | choice | – | – | ✔ (60) |  | `4-(+4) = 4+4 → subtractPositive` |
| Ch9 Notation | claimOrder | choice | – | – | ✔ (60) |  | `B<C<0<A → negative` |
| Ch9 Notation | storyStart | numeric | – | – | ✔ (60) |  | `(see prompt) → 8` |

## Verification
- Unit: 2,469 tests passed (tsc, eslint clean). Per family: determinism, soundness over 200 seeds, canonical answer graded correct, every trap graded wrong, distinct options, he+en copy keys, independent brute-force checks (grids, paths, banks, claims, sign enumerations).
- Pages: each unit played through the real UI, retry after wrong answer, no raw keys, math kept LTR.
- e2e: `e2e/signedAddSubNotation.spec.ts` (routes, lessons→practice, three levels × 360/1280px, retry/fluency, English LTR, legacy activity).
- Visual: sampled sessions across all units/levels in he and en at 360px and 1280px (overflow, raw keys, clipped content). See the final report for findings.

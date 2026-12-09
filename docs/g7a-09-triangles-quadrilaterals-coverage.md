# G7A-09 Triangles and quadrilaterals: coverage

Branch `feature/g7a-09-triangles-quadrilaterals`, worktree `/Users/salgranaty/gitlab/mathematico-g7a-09`, created from `origin/dev`. Not pushed.

## Source

The textbook PDFs and the teacher guide were not available to this work. Status: **source unavailable**. The scope below follows the task spec (`G7A-09_triangles-and-quadrilaterals.md`) only. The exact chapter and page scope (chapters 28 to 31, pages 292 to 323) is **UNVERIFIED** and no textbook content was invented. The practice examples are original.

## What was built

Four topics, each with an interactive lesson (3 or 4 steps) and a practice activity, plus a mixed review. All practice has three tiers (basic, intermediate, advanced) and 5/10/20 questions, with no timed challenge.

| Topic | Lesson route | Practice route |
| --- | --- | --- |
| T1 Equilateral triangle | `/grade/7/geometry/equilateral-triangle-lesson` | `/grade/7/geometry/equilateral-triangle` |
| T2 Isosceles triangle | `isosceles-triangle-lesson` | `isosceles-triangle` |
| T3 Angle sum of a triangle | `triangle-angle-sum-lesson` | `triangle-angle-sum` |
| T4 Angle sum of a quadrilateral | `quadrilateral-angle-sum-lesson` | `quadrilateral-angle-sum` |
| Mixed review | none | `triangles-quadrilaterals-review` |

Game ids: `triEquilateralLesson`, `triEquilateral`, `triIsoscelesLesson`, `triIsosceles`, `triAngleSumLesson`, `triAngleSum`, `quadAngleSumLesson`, `quadAngleSum`, `triReview`. They are appended after the G7A-08 angle games. No existing id, path or stored progress changed.

Design:

- A polygon figure model (`src/signedNumbers/polygons/polyModel.ts`) holds real coordinates. Figures are built from angles and side lengths first (`polyBuild.ts`: law of sines, `quadFromSplit` for a quadrilateral built from two triangles on a diagonal, so a concave shape is always realisable), then placed, turned and mirrored.
- `figureProblems` measures the drawing back: every angle mark must re-measure to its stated value (reflex included), equal ticks must mean equal lengths, stated side lengths must be in proportion, the outline must be simple (or deliberately crossing), corners not too sharp, segments not too short, and every label must have room.
- `assertQuestionIsSound` runs these checks on every built question. A question whose figure fails is rebuilt, never shown.
- Figures that are only sketches (the "is there enough information" family and the contradiction case) are marked not to scale and carry a visible caption.
- Answers are graded mathematically: numeric (with several accepted values where a question has two valid cases), choice, and open (three angles typed by the student, checked by conditions).
- Hebrew copy puts whole sums and equations in one left-to-right isolate (`isolateRuns`, only for `triUnit.` keys). Figures are `dir="ltr"`.
- Shared files touched: `question.ts` (new unit ids and an optional `poly` field), `generatorKit.ts` (the poly soundness check), `SignedQuestionView.tsx` (renders `PolyView`, applies `isolateRuns`), `games.ts`, `registry.ts`, `App.tsx`. All i18n is in new fragment files (`triUnit.json`, `triUnit.lessons.json`, en and he).

## Requirement matrix

| ID | Requirement | Status | Where |
| --- | --- | --- | --- |
| T1 | Identify by three equal sides, in any orientation and size | FULLY | `isEq` (lengths and tick marks), lesson steps `sizes`, `turn`, `non` |
| T1 | Six triangles round a point give 360 / 6 = 60, observation vs reason | FULLY | lesson `around` (add a triangle at a time, gap shown), `eachAngle`, `fanGap` |
| T1 | Every angle is 60 at any size; perimeter and side from perimeter | FULLY | `eachAngle`, `perim`, `sideFromPerim`, `claims` |
| T1 | Composite angles: roof, rhombus of two triangles, star | FULLY | `roofAngle`, `rhombusAngle`, `starAngle`, `starPerimeter` |
| T1 | Non-examples and justification, counterexample | PARTIAL | non-examples and a typed counterexample (`counterTri`) yes; free-text justification is multiple choice |
| T2 | At least two equal sides; equilateral is isosceles | FULLY | `identify`, `inclusive`, lesson `inclusive` |
| T2 | Legs, base, apex from marks, any orientation | FULLY | `nameParts`, lesson `parts` (up, down, on its side) |
| T2 | Equal base angles by folding; reason vs experiment | FULLY | lesson `fold` slider, `fold`, `reasonFold` |
| T2 | Valid and invalid statements, missing equal sides and angles | FULLY | `statements`, `baseAngleEqual`, `legSide`, `equalSidesFromAngles` |
| T2 | Equilateral needs a chosen base | FULLY | `eqBase` |
| T2 | Computations that need 180 deferred to T3 and the review | FULLY | the isosceles unit uses no angle-sum step; it is used in T3 (`isoAngles`) and the review |
| T2 | Two possible cases | FULLY | `twoCases` (accepts both values), `isoCases` in T3 |
| T3 | Cut and arrange three angles on a line; experiment, not proof | FULLY | lesson `cut` (states plainly that it is not a proof) |
| T3 | Missing angle, classify, possible or impossible triples (positive) | FULLY | `missingAngle`, `classify`, `possible` (zero angle included) |
| T3 | Apex 40 gives base 70; base 55 gives apex 70 | FULLY | `isoAngles` |
| T3 | Right triangle, reverse constraints, several valid triples | FULLY | `rightAcute`, `openTriple` (open response, any valid triple) |
| T3 | Why two obtuse angles are impossible | FULLY | `twoObtuse` (reason as multiple choice) |
| T3 | Exterior angle derived, not memorised | FULLY | lesson `exterior`, `exterior`, `exteriorDerive` |
| T3 | Vertical angles, bisectors, nested triangles, multi-step | FULLY | `crossLines`, `bisector`, `nested`, review `mixChain` |
| T3 | Ratio and algebraic expressions | FULLY | `ratio`, `algebra` |
| T3 | Contexts: sails, roofs, tents | FULLY | `missingAngle` context variants |
| T3 | Insufficient information vs impossibility; error diagnosis | FULLY | `verdict` (determined, insufficient, contradiction), `errorFind` |
| T4 | Simple closed four-sided polygon, convex, concave, not-a-quadrilateral | FULLY | lesson `kinds`, `kindOf` (decided by measuring the drawn figure) |
| T4 | A valid interior diagonal splits into two triangles | FULLY | lesson `diagonal` (decided from the drawn coordinates), `splitDiagonal`, `concaveDiagonal` |
| T4 | Both diagonals double-count the centre (720 - 360) | FULLY | lesson `both`, `doubleCount` |
| T4 | Missing angle, equal unknowns, all-equal gives all right | FULLY | `missingAngle`, `equalUnknown`, `allEqual`, `twoEqual` |
| T4 | Possible or impossible sets; reflex angle marked | FULLY | `possibleSet`, `possibleReflex`, `reflex`, concave figures with a long-sweep arc |
| T4 | Exterior and adjacent, diagonal sub-angles, multi-step with a triangle | FULLY | `exteriorAdjacent`, `diagonalSub`, `multiStep` |
| T4 | Ratio and expressions, verdict, error diagnosis | FULLY | `ratio`, `algebra`, `verdict`, `errorFind` |
| T4 | No assumption of rectangle or parallelogram properties | FULLY | no family uses them |
| Mixed | Review across all four topics | FULLY | borrowed families plus a new multi-concept `mixChain` |
| Eng | Rotate and mirror; not-to-scale label; consistent ticks, arcs, vertices, diagonals | FULLY | `place`, `figureProblems`, `notToScale` caption |
| Eng | Valid alternative answers and angle names | PARTIAL | numeric multi-value and open-response conditions yes; no free-text reasoning sequence is parsed |
| Gap | Free-text explanations | PARTIAL | not supported by the engine; reasons are asked by multiple choice |
| Gap | Drag construction of a diagonal or fold in practice | NOT COVERED | the lessons have interactive folding and choosing; practice has no drag response |
| Gap | Real-world photographs | NOT COVERED | context questions use drawn figures only |
| Gap | Textbook chapter and page scope | UNVERIFIED | source unavailable |
| Gap | Teacher guide alignment | UNVERIFIED | source unavailable |

## Tests and evidence

- `src/signedNumbers/__tests__/triUnits.test.ts`: per unit, placeholders in prompts, explanations and option labels in both languages; sound graded questions over 150 seeds per family and tier; translation keys exist in he and en; every figure passes `figureProblems`; a numeric answer equals the angle re-measured from the drawn coordinates; angles of every drawn triangle and quadrilateral sum to 180 or 360 measured from coordinates; variety; sessions of 5, 10, 20; a stress test over thousands of seeds with `assertQuestionIsSound`. Plus he and en key and placeholder parity, reachability of every copy key, and `figureProblems` over every lesson figure.
- `src/components/signedNumbers/__tests__/isolateRuns.test.ts`.
- `src/pages/__tests__/TriangleUnitPages.test.tsx`: all five practice pages through the real UI (correct, wrong then retry, Hebrew without raw keys), lesson walk-throughs in he and en, lesson interactions, registration.
- `e2e/trianglesQuadrilaterals.spec.ts`: topic page links, lessons at 360 and 1280, practice setup and a whole 5-question session per tier, a wrong answer, left-to-right figures with no raw keys in he and en.
- Screenshots at 360 and 1280 px, he and en, were viewed for the lessons and for the practice figures of every unit and the intermediate and advanced tiers. Fixed on the way: Hebrew degree lists and equations laid out backwards (lessons and questions), and a hub vertex letter (`A` in the fan of triangles) hidden under the arcs.

## Known gaps and notes

- The `geometryGrade7Page.subtitle` text still describes only the older angle content. It is an existing key and was not edited.
- Reasons ("why") are multiple choice, not free text.
- Practice has no drag-based response; the interaction is in the lessons.
- Photographs are not covered.
- The star in `starPerimeter` and `starAngle` is the six-pointed star made from a regular hexagon and six equilateral triangles only.

# G7A-08 Angle properties: coverage

Branch `feature/g7a-08-angle-properties`, worktree `/Users/salgranaty/gitlab/mathematico-g7a-08`, created from `origin/dev`. Not pushed.

## Source

The textbook PDFs were not available to this work. Status: **source unavailable**. The scope below follows the task spec (`G7A-08_angle-properties.md`) only. The exact chapter and page scope of the textbook is **UNVERIFIED** and no textbook content was invented.

## What was built

Four topics, each with an interactive lesson (4 steps) and a practice activity, plus a mixed review. All practice has three tiers (basic, intermediate, advanced) and 5/10/20 questions, with no timed challenge.

| Topic | Lesson route | Practice route |
| --- | --- | --- |
| Sum and difference of angles | `/grade/7/geometry/angle-sum-lesson` | `/grade/7/geometry/angle-sum` |
| Angle bisector | `angle-bisector-lesson` | `angle-bisector` |
| Adjacent supplementary angles (linear pair) | `linear-pair-lesson` | `linear-pair` |
| Vertical angles | `vertical-angles-lesson` | `vertical-angles` |
| Mixed review | none | `angle-properties-review` |

Game ids: `angleSumLesson`, `angleSum`, `angleBisectorLesson`, `angleBisector`, `angleLinearLesson`, `angleLinear`, `angleVerticalLesson`, `angleVertical`, `angleReview`. They are appended after the six existing angle games. No existing id, path or stored progress changed.

Design: a semantic angle model (`src/signedNumbers/angles/angleModel.ts`) is the single source of truth. One vertex, rays with integer directions, opposite-ray pairs, and arcs with a value. The SVG (`AngleView`) is drawn from the model. Figures are drawn to scale; only "is there enough information" style questions are marked not to scale. Every built question is checked (`figureProblems`): arcs re-measure to their stated value, equal tick marks mean equal measures, right-angle marks only at 90, rays at least 12 degrees apart, a straight line only where rays are exactly 180 apart, no overlapping arcs on one level, no colliding labels. Figures are randomly rotated and mirrored. Answers are graded mathematically.

## Requirement matrix

| Requirement | Status | Notes |
| --- | --- | --- |
| G1 sum of adjacent angles, part from whole, right/straight totals | FULLY | `sum` families, basic to advanced |
| G1 difference, overlapping angles, three parts, several rays | FULLY | `diffTwo`, `overlapCheck`, `threeParts`, `multiRay` |
| G1 algebraic expressions as angle sizes | FULLY | `eqAlgebra`, solved by scanning integers in tests |
| G1 error diagnosis, "enough information" | FULLY | `errorDiagnosis`, `determined` (determined / insufficient / contradiction) |
| G2 bisector: half of whole, whole from half, is it a bisector | FULLY | basic tier |
| G2 bisector with expressions, nested bisectors, paper folding, reason | FULLY | intermediate tier |
| G2 bisectors of a linear pair (90 degrees), combined, coordinate symmetry | FULLY | advanced tier; coordinate figures have axes but no tick labels |
| G2 construct a bisector | PARTIAL | only in the lessons (dragging a ray to exact integer degrees). No drag-based construction response in practice |
| G3 linear pair: supplement, recognise a pair, equal pair, context | FULLY | basic tier |
| G3 ratio and expression pairs, kind comparison, possible values | FULLY | intermediate tier |
| G3 bisectors of a linear pair, not adjacent, three rays on a line, proof of 90 | FULLY | proof asked as multiple choice |
| G4 vertical angles: opposite equal, adjacent supplementary, identify, which is equal | FULLY | basic tier |
| G4 expressions, perpendicular lines, sum of two, non-example, reason, extra ray | FULLY | intermediate tier |
| G4 three lines through one point, bisector and opposite ray, chains of steps | FULLY | advanced tier |
| Mixed review across all four topics | FULLY | borrowed families plus a new multi-concept `mixAll` |
| Interactive lesson before each practice | FULLY | 4 steps each, with a draggable and keyboard-operable ray |
| Angles at different vertices ("unrelated vertices") | NOT COVERED | the model has one vertex |
| Free-text explanations | PARTIAL | not supported by the engine; reasons are asked by multiple choice (`reasonStep`, `reasonWhy`, `halvesProof`) |
| Real-world photographs | NOT COVERED | context questions use drawn figures only |
| Triangle angle sum | NOT COVERED on purpose | belongs to another unit |
| Textbook chapter and page scope | UNVERIFIED | source unavailable |
| Hebrew RTL with maths isolated left to right | FULLY | equations, angle names and degrees are isolated; checked on screenshots at 360 and 1280 px, in he and en |

## G7A-07 audit and reuse

The existing Grade 7 angle activities (identify, types, notation, compare, construct, measure; see `grade7-angles-coverage-audit.md`) were left untouched and are still registered. The new work reuses the shared declarative engine (`defineAlgUnit`, `defineSignedActivity`, `SignedPracticePage`, `LessonSteps` helpers) and adds one optional `angle` field on `SignedQuestion`.

## Known gaps and notes

- The `geometryGrade7Page.subtitle` text still describes only the older angle content. It is an existing key and was not edited.
- Practice offers no drag-based construction response (see PARTIAL above).
- Unrelated vertices and photographs are not covered.
- `src/training/__tests__/registry.test.ts` is flaky independent of this work: with an unseeded draw, `coordReading` (G7A-01) occasionally builds a question whose axis has too many intervals ("x axis has too many intervals (25)"). It passed on re-run. Not changed here.

## Tests

- `src/signedNumbers/__tests__/angleUnits.test.ts`: for every unit, soundness over 150 seeds per family and tier, copy keys present in he and en, every `{{placeholder}}` has a value, figures faithful to their data, numeric answers equal to the angle re-measured from the drawing, variety, sessions of 5/10/20, and every copy key reachable.
- `src/signedNumbers/__tests__/angleBruteForce.test.ts`: independent re-derivation of pair recognition by rays, equations decided by measuring, scanning integer x for each expression family, ratios, possible values, coordinate symmetry with unit vectors, verdict kinds, three lines, tick and right marks.
- `src/signedNumbers/__tests__/angleModel.test.ts`: wraparound at 0/360, 90 and 180 boundaries, hairline angles, overlap and level rules, rotation and mirror invariance, label collision, linear pair versus vertical definitions, the perpendicular case.
- `src/pages/__tests__/AngleUnitPages.test.tsx`: setup UI, whole sessions answered through the UI in en and he, wrong then retry, Hebrew without raw keys, lessons walked to the practice link, keyboard-turned ray, registration.
- `e2e/angleProperties.spec.ts` (Playwright on the production build): topic page links, lessons at 360 and 1280 px, practice setup and no overflow, a whole 5-question session per topic and tier, wrong answer then retry, left-to-right figures in he and en.

Total new tests: 120 unit/page tests (4 files) and 38 e2e tests.

## Defects found and fixed during verification

- A prompt placeholder (`{{target}}`) was missing from one explanation (vertical `extraRay`); a new test now checks every placeholder in every unit.
- `identifyPair` shuffled options with `sort(() => random() - 0.5)`, which gave a different order in Node and Chromium, so a seeded session was not reproducible. It now uses the shared seeded `shuffle`.
- Hebrew equations such as `∠AOB = 93°` were split by the bidi algorithm; the Hebrew copy now wraps each equation in one left-to-right isolate.
- Overlapping labels in lesson figures (whole angle label against part labels) fixed with a larger label radius.

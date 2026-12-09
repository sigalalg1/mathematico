# G7A-11 Perimeter and area: coverage

Branch `feature/g7a-11-perimeter-area`, worktree `/Users/salgranaty/gitlab/mathematico-g7a-11`. Not pushed.

## Source

The textbook PDFs and the teacher guide were not available. Status: **source unavailable**. The scope follows the task spec only (Chapter 33, sections S1 to S4); exact chapter and page scope is **UNVERIFIED**. Practice examples are original.

## What was built

Four topics, each with a short interactive lesson (3 steps) and a practice activity, plus a mixed review. Practice has three tiers and 5/10/20 questions, no timed challenge.

| Topic | Lesson route | Practice route |
| --- | --- | --- |
| Rectangles and composite shapes (S1) | `/grade/7/geometry/rectangles-area-lesson` | `rectangles-area` |
| Right-triangle area (S2) | `right-triangle-area-lesson` | `right-triangle-area` |
| Height and general triangle area (S3) | `triangle-height-area-lesson` | `triangle-height-area` |
| Perpendicular diagonals, S = d1*d2/2 (S4) | `perpendicular-diagonals-lesson` | `perpendicular-diagonals` |
| Mixed review | none | `perimeter-area-review` |

Game ids: `areaRectLesson`, `paRect`, `areaRightTriLesson`, `paRightTri`, `areaTriLesson`, `paTri`, `areaDiagLesson`, `paDiag`, `paReview`. Practice game ids equal the unit ids so the training registry resolves them.

## Design decisions

- Figures are drawn from an exact model (`src/signedNumbers/area/areaModel.ts`, `units/areaKit.ts`). `PolyFigure.measures` makes the drawing measured back against the stated area, length or perimeter (tolerance 1e-6) inside `figureProblems`.
- Rectilinear holes and composite shapes are supported in `PolyView`.
- No Pythagorean theorem and no general polygon formulas; every length needed is given or read from the grid.
- On a diagonal quadrilateral a diagonal label at the crossing has no room, so those labels are dropped and the prompt states both lengths.
- Every generated question passes `assertQuestionIsSound`, a graded canonical answer, and a trap-not-correct check (about 5000 seeds per unit).
- Lessons use buttons instead of free dragging.
- Hebrew copy isolates math and unit runs left to right (`isolateRuns`, extended to `areaUnit.` keys).
- Shared files touched additively: `polyModel.ts`, `PolyView.tsx`, `isolateRuns.ts`, `question.ts`, `games.ts`, `registry.ts`, `App.tsx`.

## Status

| Area | Status |
| --- | --- |
| S1 rectangle area and perimeter, missing side, composite and L shapes, unit conversion, algebraic sides | FULLY |
| S2 right-triangle area as half a rectangle, legs as base and height | FULLY |
| S3 height (inside, outside, on a side), area of a general triangle, coordinate triangles, composite | FULLY |
| S4 area from perpendicular diagonals (kite, rhombus, square, general), missing diagonal, claims check | FULLY |
| Price and cost problems (ch. 33: tiling with a price per tile, painting a wall less a window or door, fencing less a gate, a border left untiled, a tiled path, comparing two tile offers, grass on a right-triangle bed, the shade sail with fabric and cables). Added as families `priceTiles`, `priceArea`, `priceFence`, `priceBorder`, `pricePath`, `priceCompare` (paRect), `priceTriangle` (paRightTri), `sailCost` (paDiag) and in the review; copy in `geomCost.json`, tests in `geomContextUnits.test.ts`, `e2e/geometryContexts.spec.ts` | FULLY for these contexts. Book ex. 13 (cheaper paving), 48-49 (right-triangle tiling with cost) were not legible in the scan and are not mirrored one to one |
| Concave quadrilaterals | NOT COVERED |
| Pythagorean theorem, general polygon formulas, trapezoid and parallelogram formulas | NOT COVERED (out of scope per spec) |
| Lessons with free dragging of figures | PARTIAL (buttons and steps only) |
| Free-text justification | NOT COVERED |
| Hebrew copy reviewed by a native teacher | UNVERIFIED |
| Textbook chapter and page scope, notation conventions | UNVERIFIED |

## Tests

- `src/signedNumbers/__tests__/areaModel.test.ts`, `areaUnits.test.ts`
- `src/pages/__tests__/AreaUnitPages.test.tsx`
- `e2e/perimeterArea.spec.ts` (37 tests)

# Grade 4 planar geometry: coverage index (G4G-01 to G4G-05)

One row per skill, with page range, route, evidence and status. No Grade 4 textbook scans exist, so every page range is a curriculum anchor and source coverage is UNVERIFIED. Existing Grade 4 geometry matrix (125 families before G4G-01): `docs/grade4-geometry-coverage.md`.

## Task status

| Task | Topic | Status |
|---|---|---|
| G4G-01 | Polygons and diagonals (pp. 26-36) | DONE (this file, rows below; details in `docs/coverage/G4G-01.md`) |
| G4G-02 | Quadrilaterals, rectangles, squares, triangles (pp. 37-70) | DONE (rows below; details in `docs/coverage/G4G-02.md`) |
| G4G-03 | not yet specified in this file | NOT STARTED |
| G4G-04 | not yet specified in this file | NOT STARTED |
| G4G-05 | not yet specified in this file | NOT STARTED |

## G4G-01 rows (pp. 26-36)

| Skill | Route | Evidence | Status |
|---|---|---|---|
| Closed straight-sided polygon vs open, curved, self-crossing figures | `/grade/4/geometry/polygons` (+ `/learn`), concepts | families `isPolygon`, `whichIsPolygon`, `selectAllPolygons`, `whyNotPolygon`; `polygons.questions.test.ts` | FULL (existing), source UNVERIFIED |
| Sides, vertices, naming and counting polygons | `/grade/4/geometry/polygons` | `countSides`, `countVertices`, `nameFromFigure`, `selectType` | FULL (existing) |
| Adjacent and nonadjacent vertices | `/grade/4/geometry/diagonals` | `side-or-diagonal`, new `nonadjacent-vertices`; `g4g01.diagonals.test.ts` | FULL |
| Convex and concave polygons | `/grade/4/geometry/polygons`, `/diagonals` | `selectConcave`, `concave-select-all`, `concave-outside-select` | FULL |
| Diagonal defined by nonadjacent vertices (not by being inside) | `/grade/4/geometry/diagonals` (+ `/learn`) | `identify-diagonal`, `external-vs-invalid`, `true-false` | FULL (existing) |
| Select valid diagonals among distractors | `/grade/4/geometry/diagonals` | `select-all-diagonals`, `rotated-diagonals`, `not-a-diagonal`, new `concave-select-all` | FULL |
| Draw one diagonal; all from a marked vertex; all without duplicates | `/grade/4/geometry/diagonals` | `draw-one-diagonal`, `draw-all-from-vertex`, `draw-all-diagonals`, new `concave-draw-from-vertex`, `draw-two-vertices` | FULL |
| Select / count the diagonals of one vertex | `/grade/4/geometry/diagonals` | new `select-from-vertex`, `count-from-vertex` | FULL (new) |
| Compare different vertices of the same polygon | `/grade/4/geometry/diagonals` (+ `/learn` step 10) | new `compare-vertices`, `busiest-vertex`, `VertexCompare` | FULL (new) |
| Triangle 0, quadrilateral 2, pentagon 5 by counting (no formula) | `/grade/4/geometry/diagonals` (+ `/learn` step 9) | `growth-sequence`, `growth-pattern`, `count-all-diagonals`, `DiscoveryDemo` | FULL (existing) |
| Rotated, irregular and concave polygons; exterior diagonals | `/grade/4/geometry/diagonals` | `rotated-diagonals`, `concave-draw-all`, new intermediate concave families | FULL |
| Construction: tap two vertices, toggle / remove, undo, submit | every draw question | `DrawBlock` chips and toggle; `Geo4G4g01.test.tsx`, `e2e/g4gPolygonsDiagonals.spec.ts` | FULL (new) |
| Validator: unordered pairs, cyclic adjacency, duplicates, triangle zero, concavity, invalid polygons | `grading.ts`, `math.ts` | exhaustive oracle test in `g4g01.diagonals.test.ts` | FULL |

## G4G-02 rows (pp. 37-70)

Trapezoid convention: exactly one pair of parallel sides (a parallelogram, rectangle, rhombus or square is not a trapezoid). Stated in the UI and tested.

| Skill | Route | Evidence | Status |
|---|---|---|---|
| Rectangle / square from marks; a square is a rectangle | `/grade/4/geometry/polygons`, `/quadrilaterals` | existing `squareRect`, `selectRectSquare`; new `identifyRectSquare`, `selectAllOfKind` | FULL (existing + new), source UNVERIFIED |
| Opposite and adjacent sides | `/grade/4/geometry/quadrilaterals` (+ `/learn` step 1) | `oppositeAdjacent`; `g4g02.quadrilaterals.test.ts` | FULL (new) |
| Count right angles and pairs of parallel sides | `/quadrilaterals` | `countRightAngles`, `countParallelPairs` | FULL (new) |
| Parallelogram, rhombus, trapezoid, kite: names, properties, inclusion | `/quadrilaterals` (+ `/learn` steps 2-4) | `quadName`, `inclusionStatement` (14 statements, exhaustive oracle), `claimCheck` | FULL (new) |
| Exact right angle (near-90 figures, grid coordinates) | `/quadrilaterals` (+ `/learn` step 5) | `tapRightCorners`, `gridRectCheck`, `quadFacts` in `src/geometry4/exact.ts`; `g4g02.exact.test.ts` | FULL (new) |
| Build / complete rectangles, squares and other kinds on the grid | `/quadrilaterals` | `buildQuadKind`, `completeRectangle` (checked for every point and pair on 9x9) | FULL (new) |
| Shapes made of triangles; perimeter comparison | `/quadrilaterals` (+ `/learn` step 6) | `composeShape`, `composeCompare`, `src/geometry4/trianglePieces.ts`; `g4g02.pieces.test.ts` | FULL (new) |
| Triangles: classification and construction | `/grade/4/geometry/triangles` | existing Unit 4 (linked from `/quadrilaterals/learn` step 7) | FULL (existing), source UNVERIFIED |
| Source page coverage pp. 37-70; native Hebrew review | | no textbook scans | UNVERIFIED |

## G4G-03 to G4G-05

NOT STARTED. Rows will be added here by each task.

# Grade 4 planar geometry: coverage index (G4G-01 to G4G-05)

One row per skill, with page range, route, evidence and status. No Grade 4 textbook scans exist, so every page range is a curriculum anchor and source coverage is UNVERIFIED. Existing Grade 4 geometry matrix (125 families before G4G-01): `docs/grade4-geometry-coverage.md`.

## Task status

| Task | Topic | Status |
|---|---|---|
| G4G-01 | Polygons and diagonals (pp. 26-36) | DONE (this file, rows below; details in `docs/coverage/G4G-01.md`) |
| G4G-02 | Quadrilaterals, rectangles, squares, triangles (pp. 37-70) | DONE (rows below; details in `docs/coverage/G4G-02.md`) |
| G4G-03 | Area of rectangles and composite shapes, shared grid engine (pp. 72-91) | DONE (rows below; details in `docs/coverage/G4G-03.md`) |
| G4G-04 | Perimeter versus area (pp. 92-108) | DONE (rows below; details in `docs/coverage/G4G-04.md`) |
| G4G-05 | Reflection and rotational symmetry (pp. 110-136) | DONE (rows below; details in `docs/coverage/G4G-05.md`) |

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

## G4G-03 rows (pp. 72-91)

Shared grid engine (pure): `src/geometry/grid/` (cells, regions, partition verifier, selection/draw reducers, architect constraints + solver); renderers `src/components/geometry/grid/`. Reuses the Grade 7 `compositeShape` polygon model (`src/signedNumbers/area/areaModel.ts`). Grade 4 area before this task: concept recognition only.

| Skill | Route | Evidence | Status |
|---|---|---|---|
| Area as covering with unit squares; count cells; rows x columns; rectangle and square area | `/grade/4/geometry/area` (+ `/learn` steps 1-2) | `countSquares`, `rowsColumns`, `squareArea`; `g4g03.area.test.ts` | FULL (new), source UNVERIFIED |
| Compare areas; equal areas of different shapes; rearranging keeps area | `/area` (+ `/learn` step 3) | `compareAreas`, `rearrange` | FULL (new) |
| cm2 / m2 and sensible estimates | `/area` (+ `/learn` step 4) | `unitChoice`, `estimateArea`, unit label after every count box | FULL (new) |
| Missing side from area; square side via multiplication facts | `/area` | `missingSide`, `squareSide` | FULL (new) |
| Tiling: tile count vs area; whole tiles fit; enough tiles | `/area` (+ `/learn` step 5) | `tilesCount`, `tilesArea`, `tilesFit`, `tilesEnough`; exhaustive cover-search oracle | FULL (new) |
| Composite L/U/T/step shapes: add, subtract, many valid partitions, equal-area partitions | `/area` (+ `/learn` step 6) | `compositeAdd`, `compositeSubtract`, `partitionShape`, `equalPartition`; every enumerated partition checked | FULL (new) |
| Doubling one or both dimensions; surrounding strips; area vs perimeter calculation; claims | `/area` | `doubleOne`, `doubleBoth`, `stripAround`, `areaCalc`, `areaClaim` | FULL (new) |
| Draw rectangles by area / side / square on a bounded grid | `/area` | `drawRect`, `drawTwo` (`RectBoard`, tap two corners or keyboard) | FULL (new) |
| Architect challenge on a bounded grid (rooms, area/shape constraints, no overlap, full coverage); the 18 x 10 plan | `/area` (+ `/learn` step 7) | `roomPlan` (3 tiers), `grandPlan`; generated from a feasible partition, proved by the exhaustive solver, graded by constraints | FULL (new) |
| Source page coverage pp. 72-91; native Hebrew review | | no textbook scans | UNVERIFIED |

## G4G-04 rows (pp. 92-108, UNVERIFIED anchor)

Perimeter as the length around the boundary, kept distinct from area. Engine extension (additive): `src/geometry/grid/perimeter.ts` (outer vs hole boundary, edge keys, shape enumeration, extrema, rectangle factor pairs). Details in `docs/coverage/G4G-04.md`.

| Skill | Route | Evidence | Status |
|---|---|---|---|
| Perimeter as boundary length; trace exposed edges (outer vs hole); count around | `/grade/4/geometry/perimeter` (+ `/learn` steps 1-2) | `traceEdges`, `traceHole`, `countAround`, `perimeterOrAreaWord`, `unitsFor`; `g4g04.perimeter.test.ts` | FULL (new), source UNVERIFIED |
| Estimate and compare perimeters | `/perimeter` | `compareShapes`, `ribbonFit` | FULL (new) |
| Polygon, rectangle, square perimeter; L-shapes; missing side; equivalent strategies; common errors | `/perimeter` (+ `/learn` step 3) | `sidesSum`, `rectPerimeter`, `squarePerimeter`, `lShapePerimeter`, `missingSide`, `strategyChoice`, `errorFind` | FULL (new) |
| Fixed area vs fixed perimeter (12: 26/16/14; 20: five rectangles; square of 28 has area 49) | `/perimeter` (+ `/learn` step 4) | `drawFixed`, `fixedCompare`, `howManyRects`, `extremum`, `determined`, `squareFrom`, `drawBoth`, `impossibleCombo` | FULL (new) |
| Build shapes under one or two constraints; extreme perimeter | `/perimeter` | `buildShape`, `extremeShape`; feasibility proved by brute-force enumeration | FULL (new) |
| Split, join, rearrange, cut-outs | `/perimeter` (+ `/learn` step 5) | `joinShapes`, `cutPieces`, `rearrange`, `cutout` | FULL (new) |
| Fencing, paving, paths, relevant data, units cm/m vs cm2/m2 | `/perimeter` (+ `/learn` steps 6-7) | `fencing`, `paving`, `relevantData`, `whichData`, `claimCheck` | FULL (new) |
| Source page coverage pp. 92-108; native Hebrew review | | no textbook scans | UNVERIFIED |

## G4G-05 rows (pp. 110-136, UNVERIFIED anchor)

Reflection and rotational symmetry in three independent units. Shared transformation engine in the neutral `src/geometry/transform/` (re-exports the exact Grade 7 motion model, adds polygon, square-grid and triangular-lattice symmetry). Details in `docs/coverage/G4G-05.md`.

| Skill | Route | Evidence | Status |
|---|---|---|---|
| Line of symmetry by folding; is a line an axis; count all axes (slanted, none); near-miss figures | `/grade/4/geometry/reflection` (+ `/learn` steps 1-3) | `hasAxis`, `isAxis`, `countAxes`, `selectAxes`, `claimCount`, `equalHalves`; `g4g05.facts.test.ts` (independent point-set reflection) | FULL (new), source UNVERIFIED |
| Mirror images of points and patterns; complete across vertical, horizontal, diagonal, two axes at once; both sides missing | `/reflection` (+ `/learn` step 4) | `mirrorPoint`, `completeOne`, `completeTwo`, `drawAxes`; completion accepts any pattern equal to the exact closure | FULL (new) |
| Fold and cut; holes on the fold join | `/reflection` (+ `/learn` step 5) | `foldCutCount` | FULL (new) |
| Turning a figure about a centre; does a turn fit; order of rotation (full turn counted once); turn to match | `/grade/4/geometry/rotation` (+ `/learn` steps 1-2) | `turnTest`, `orderCount`, `selectTurns`, `turnToMatch`, `findCenter`; slider, snap and step buttons | FULL (new) |
| Four classes: reflection only, rotation only, both, neither; ideal against a real (approximate) design | `/rotation` (+ `/learn` steps 3 and 7) | `classify`, `patternClass`, `ideal` | FULL (new) |
| Complete patterns under half and quarter turns; triangular grid with turns of 60, 120, 180 degrees | `/rotation` (+ `/learn` steps 4-5) | `completeTurn`, `completeTri`, `patternOrder` | FULL (new) |
| Optional mandala builder | `/rotation/learn` step 6 | `PaintDemo` mode `mandala`, `TriPaintDemo` | FULL (new, cheap) |
| Axes and order of familiar shapes (triangles, quadrilaterals, isosceles trapezoid, regular polygons); diagonal is not always an axis | `/grade/4/geometry/symmetry-shapes` (+ `/learn` steps 1-2) | `shapeAxes`, `shapeOrder`, `shapeFacts`, `diagonalVsAxis`, `trueFalse` | FULL (new) |
| Circle: infinitely many axes, every turn fits | `/symmetry-shapes` (+ `/learn` step 3) | `circle` | FULL (new) |
| Claims, counterexamples, find a shape from its properties | `/symmetry-shapes` (+ `/learn` steps 4-5) | `counterexample`, `inferShape` | FULL (new) |
| Reflection on the triangular lattice; free-form drawing of mirror images | | not implemented | GAP |
| Source page coverage pp. 110-136; native Hebrew review | | no textbook scans | UNVERIFIED |

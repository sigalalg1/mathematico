# Grade 7 Coordinate System, G7A-01 coverage (segment lengths, perimeter and area, four quadrants, reading the plane)

Branch `feature/g7a-01-coordinate-system` (from `origin/dev`, which already contains G7A-03 to G7A-06). The task brief names this file `g7a-01-coordinate-system-coverage.md`; the spec text says `g7a-01-coordinate-coverage.md`. The brief's name is used.

Source status. The textbook PDFs and teacher guides were NOT available to this task. Anything below that says "textbook scope" is therefore UNVERIFIED: the C01 to C58 checklist in the spec was used as the only source, and no claim is made that the generated questions match the textbook's wording, order or examples. All worked examples are original.

The "Example" column is an illustration of the kind of question, written from the generator descriptions, not a quotation of one fixed generated question (the questions are generated). The one fixed numeric case that a test pins is the spec's rectangle A(-3,3) B(4,3) C(4,-2) D(-3,-2), perimeter 24, area 35.

Status values: FULLY COVERED / PARTIALLY COVERED / NOT COVERED / UNVERIFIED. Test legend: U = `src/signedNumbers/__tests__/coordinateUnits.test.ts` (150 seeds per family and tier, independent recomputation), P = `src/pages/__tests__/CoordinateUnitPages.test.tsx` (whole 20-question sessions through the real UI, wrong-then-right retries, Hebrew copy), X = `e2e/coordinatePlane.spec.ts` (Playwright against the production build), L = lesson walk-through in P and X.

## Routes (under `/grade/7/coordinate-system`)
| Route | What |
| --- | --- |
| `/segment-lengths-lesson`, `/segment-lengths` | Lesson (4 steps) and practice: lengths of horizontal and vertical segments |
| `/perimeter-area-lesson`, `/perimeter-area` | Lesson (4 steps) and practice: perimeter and area on the plane |
| `/four-quadrants-lesson`, `/four-quadrants` | Lesson (4 steps) and practice: quadrants, negative coordinates, spanning shapes |
| `/read-the-plane` | Practice only: reading and building on the plane (axes, scales, tables, contexts, shapes) |

Registered in `src/training/registry.ts` (4 new activities: `coordSegments`, `coordPerimArea`, `coordQuadrants`, `coordReading`), `src/data/games.ts` (7 new entries appended to `coordinateSystemGames`: `coordSegmentsLesson`, `coordSegments`, `coordPerimAreaLesson`, `coordPerimArea`, `coordQuadrantsLesson`, `coordQuadrants`, `coordReading`) and `src/App.tsx` (7 routes). All three difficulty tiers (basic, intermediate, advanced), 5/10/20 questions, no timer and no fluency challenge (`supportsChallenge` is false, tested).

## Audit of existing work
The twelve activities that were already on the topic page were kept untouched, with their ids, paths and progress: `coordinateVocabulary`, `meetTheAxes`, `hitTheTarget`, `launchTheSpaceship`, `quadrantChallenge`, `coordinateDetective`, `findThePoint`, `distancesSegments`, `shapesOnPlane`, `coordinateMission`, `drawByCoordinates`, `coordinateScale`. A test checks that all twelve ids remain and that all ids and paths are unique, and the e2e spec checks the old links are still on the topic page.

What the audit of the old activities was based on: their names and descriptions in the translation files and their routes. The old pages use the older fixed-grid component and generators, not the declarative engine. The audit did not re-play every old activity, so the claim "existing" for C01, C06, C07 below rests on those descriptions and on the activities opening (e2e smoke), not on a line-by-line review of their question generators. That is why those rows are marked PARTIALLY COVERED or UNVERIFIED rather than FULLY.

## Architecture (new)
- `src/signedNumbers/plane/planeModel.ts`: exact (rational) plane model. `Pt`, `PointRule` (is, quadrant, onXAxis, onYAxis, xEquals, yEquals, axisParallel with direction, all, not), `ShapeRule` (rectangle with area, perimeter, square, required vertex; sameCycle), `rectilinearProperties` (simple axis-aligned polygon check, rejects degenerate and self-intersecting shapes), `locate` (interior, boundary, exterior), `quadrantOf` (0 means on an axis), `quadrantsOverlapped`, `segmentKind`, `segmentLength` (null for a diagonal, so no formula is ever applied to one), `figureProblems` (a figure must fit and be readable), `hasEqualScale`.
- `src/signedNumbers/question.ts`: two new response types, `points` (modes one, set, list; an optional tap-on-plane input) and `multi` (choose all that apply). Grading is mathematical: points by exact value, sets unordered and complete, open constructions by properties. Distinct feedback for swapped x and y, missing points, extra points, not a rectangle, not a square, wrong area, wrong perimeter.
- `src/components/signedNumbers/PlaneView.tsx` (+ css) and `PlaneResponses.tsx`: SVG plane (axes, ticks, labels, grid, points, segments, polygons, filled unit squares, a reveal layer shown only after answering, snap-to-grid tap and drag using rationals, so zoom or pixel position never changes a coordinate). The plane is always `dir="ltr"`.
- `src/signedNumbers/units/planeKit.ts`, `coordSegmentsQuestions.ts`, `coordPerimAreaQuestions.ts`, `coordQuadrantsQuestions.ts`, `coordReadingQuestions.ts`: generators built with `defineAlgUnit` (so the existing session, results, difficulty and question-count machinery is reused).
- `src/components/signedNumbers/lessons/CoordinateLessons.tsx`, `src/pages/CoordinateUnitPages.tsx`: three interactive lessons, lesson page, and the practice wrappers.
- `src/i18n/locales/{he,en}/fragments/coordUnit.json`: new fragment files only. No existing key was edited.
- Shared engine edits kept minimal: `question.ts`, `answers.ts` (canonical answers for the two new types), `generatorKit.ts` (soundness checks for the new types and for figures), `SignedQuestionView.tsx` (render the plane and the two responses), `src/test/signedDriver.tsx` (answer the two new types in page tests).

## Requirement matrix
Generators: Seg = `coordSegmentsQuestions.ts`, PA = `coordPerimAreaQuestions.ts`, Quad = `coordQuadrantsQuestions.ts`, Read = `coordReadingQuestions.ts`. Validators: GRADE = `gradeAnswer` (mathematical), SOUND = `assertQuestionIsSound`, BRUTE = brute-force search over the plane in the tests, SHOE = independent shoelace recomputation in the tests.

| ID | Existing / new | Topic | Tier | Implementation | Example | Validator | Test | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | existing + new | Axes, origin, horizontal and vertical | basic | `meetTheAxes`, `coordinateVocabulary` (old); Read.pointsOnAxes, xVsY; quadrants lesson step "axes" | which point is on an axis | GRADE | U, X | PARTIALLY COVERED (old activities not re-audited line by line) |
| C02 | new | Valid versus invalid axes | basic | Read.validAxes (repeat, skip, unequal gaps) | an axis labelled 10, 20, 30, 50 | GRADE, test re-measures the spacing from the printed labels | U, X | FULLY COVERED |
| C03 | new | Equal intervals within an axis, independent scales between axes | basic, intermediate | Read.validAxes, Read.scaleRead | x steps of 1, y steps of 10, both labelled | GRADE; scale labels checked in U | U | FULLY COVERED |
| C04 | new | Missing tick label | basic | Read.missingTick (`?` marks the tick) | the tick between 20 and 40 | GRADE, test recomputes from neighbours | U | FULLY COVERED |
| C05 | new | Construct or select a valid coordinate system | basic | Read.validAxes asks the student to judge validity | see C02 | GRADE | U | PARTIALLY COVERED (judging and choosing, not constructing an axis from scratch) |
| C06 | existing + new | Read ordered pairs | basic to intermediate | `findThePoint`, `hitTheTarget` (old); Quad.readNegative, Read.readSparse, readFraction | read P at (-3, -4) | GRADE | U, P | PARTIALLY COVERED (old part not re-audited) |
| C07 | existing + new | Plot points | basic | `launchTheSpaceship`, `drawByCoordinates` (old); Quad.plotNegative with tap or typed input | place (-3, -4) | GRADE (tap uses exact snap) | U, P, X | PARTIALLY COVERED (old part not re-audited) |
| C08 | new | Distinguish x from y | basic | Read.xVsY; swapped-coordinate feedback in every point question | (4, 3) versus (3, 4) | GRADE (`swapped` message) | U, P | FULLY COVERED |
| C09 | new | Missing coordinate from a stated constraint | intermediate | Read.missingCoordinate; Seg.missingCoordOne, missingCoordAll | a point on y = 3 | GRADE, BRUTE | U | PARTIALLY COVERED (simple constraints: same x, same y, a given length; not arbitrary relations) |
| C10 | new | Varied scales | intermediate | Read.readSparse, scaleRead; Seg.lengthScaled; Quad.readNegative | steps of 5 or 10 | GRADE | U | FULLY COVERED |
| C11 | new | Fractional and decimal coordinates | intermediate | Read.readFraction; Seg.lengthFraction (answer rounded to 1e-6 before exact grading) | (1/2, -3/2) | exact rationals | U | FULLY COVERED |
| C12 | new | Common x or common y | basic | Read.commonCoord | which two points share y | GRADE | U | FULLY COVERED |
| C13 | new | Compare coordinates | intermediate | Read.compareCoords | the point farthest right | GRADE | U | FULLY COVERED |
| C14 | new | Points on axes | basic | Read.pointsOnAxes; Quad.quadrantFromSigns includes axis points | which point is on an axis | GRADE | U | FULLY COVERED |
| C15 | new | Read without a full grid | intermediate | Read.readSparse (grid 'ticks' or 'none') | only some ticks numbered | GRADE | U | FULLY COVERED |
| C16 | new | Contextual graphs, discrete points, no joining | advanced | Read.contextGraph (walk and temperature contexts, points not joined) | hours versus km walked | GRADE | U, X | FULLY COVERED |
| C17 | new | Compare and infer from data | advanced | Read.contextGraph (read, greatest, change between two points) | which hour had the most km | GRADE | U | FULLY COVERED |
| C18 | new | Table to points, and reverse | intermediate | Read.tableToPoints (match a plotted point to its table row) | pairs in a table | GRADE | U | PARTIALLY COVERED (table to point only; points to table by typing a whole table is not asked) |
| C19 | new | Match a verbal description | advanced | Read.matchDescription | "left of the y-axis and above the x-axis" | GRADE | U | FULLY COVERED |
| C20 | new | Independent axis units | intermediate, advanced | Read.scaleRead, contextGraph with titled axes | hours on x, km on y | GRADE | U | FULLY COVERED |
| C21 | new | Read polygon vertices | advanced | Read.polygonVertices (4 or 6 vertices, ordered list) | L-shape, 6 vertices | GRADE (`sameCycle`: any start, either direction) | U, P, X | FULLY COVERED |
| C22 | new | Connect points in a stated order | advanced | only through `sameCycle` order checking in polygonVertices; no drawing task | order the vertices around a shape | GRADE | U | PARTIALLY COVERED (reading vertices in order, not drawing a path) |
| C23 | new | Complete an axis-aligned rectangle | advanced | Read.completeRectSparse; Quad.completeAcross; PA.fourthVertex | fourth vertex of a rectangle | GRADE, BRUTE | U, P | FULLY COVERED |
| C24 | new | Complete a triangle under explicit constraints | advanced | Read.completeTriangle (right angle at a given vertex, a stated leg) | complete a right triangle | GRADE | U | FULLY COVERED (right triangles with legs along the axes only, by design) |
| C25 | new | Interior, boundary, exterior | advanced | Read.insideOutside | a point on an edge is on the boundary | GRADE, `locate` recomputed in the test | U | FULLY COVERED |
| C26 | new | Identify axis-parallel segments | basic | Seg.segKind (horizontal, vertical, neither) | A(1,2) B(5,2) is horizontal | GRADE | U | FULLY COVERED |
| C27 | new | Horizontal length by counting units, not ticks | basic | Seg.countGrid, lesson step 1 | 6 units | GRADE, test recounts | U, L | FULLY COVERED |
| C28 | new | Vertical length | basic | Seg.countGrid | same | GRADE | U, L | FULLY COVERED |
| C29 | new | Length from coordinates, no grid | basic, advanced | Seg.lengthCoords, lengthReversed, displacement (coordinate, signed change, length are different) | A(-3, 2), B(4, 2): 7 | GRADE, test parses the printed coordinates | U, P | FULLY COVERED |
| C30 | new | Non-unit scales | intermediate | Seg.lengthScaled | ticks worth 5 | GRADE | U | FULLY COVERED |
| C31 | new | Compare or equal lengths | intermediate, advanced | Seg.equalLengths, compareNoCalc | which segments equal AB | GRADE (multi-select) | U | FULLY COVERED |
| C32 | new | Missing coordinate from a length | intermediate, advanced | Seg.missingCoordOne, missingCoordAll | one or both possible values | GRADE, BRUTE | U | FULLY COVERED |
| C33 | new | Endpoint from a length and a direction | advanced | Seg.endpointFromLength; Quad.reverseCross | 6 units down from (3, 5) | GRADE (rule `axisParallel` with direction) | U, P, X | FULLY COVERED |
| C34 | new | All endpoints meeting the constraints; impossible constraints | advanced | Seg.allEndpoints (set, complete), impossibleCount (0 when impossible) | the four points 4 units from (3, 2): (-1, 2), (7, 2), (3, 6), (3, -2) | BRUTE over the plane in U | U, P | FULLY COVERED |
| C35 | new | Rectangle sides from vertices | basic | PA.sidesFromVertices | width 7, height 5 | GRADE, SHOE | U | FULLY COVERED |
| C36 | new | Perimeter of rectangle or square | basic | PA.rectPerimeter, squareBoth | A(-3,3) B(4,3) C(4,-2) D(-3,-2): 24 | GRADE, SHOE | U, X | FULLY COVERED |
| C37 | new | Area of rectangle or square | basic | PA.rectArea, squareBoth; lesson fills unit squares | same rectangle: 35 | GRADE, SHOE | U, L, X | FULLY COVERED |
| C38 | new | Perimeter and area of an axis-aligned composite shape | intermediate | PA.rectilinearPerimeter, lShapeArea (only outer sides; split or subtract) | L-shape | GRADE, SHOE | U, L | FULLY COVERED (L-shapes only) |
| C39 | new | Missing vertex under shape constraints | intermediate, advanced | PA.fourthVertex, missingFromArea (all positions) | C is above or below B | GRADE, BRUTE | U | FULLY COVERED |
| C40 | new | Reverse problems given perimeter or area, open construction | advanced | PA.constructRectangle, constructSquare, multiStep | area 21, perimeter 20: any such rectangle | property validator (valid rectangle, area, perimeter, square, required vertex); a bow-tie is rejected | U, P, X | FULLY COVERED |
| C41 | new | Compare areas and perimeters; equal area, different perimeter | intermediate, advanced | PA.compareShapes, equalAreaDiffPerim | 4 by 6 and 3 by 8 | GRADE | U | FULLY COVERED |
| C42 | new | Effect of moving a vertex | intermediate | PA.moveVertex | stretching a side changes the area | GRADE, SHOE | U | FULLY COVERED |
| C43 | new | Contextual perimeter and area | advanced | PA.contextGarden (fence length, paving cost) | garden on a coordinate map | GRADE | U | FULLY COVERED |
| C44 | new | Read and plot negative coordinates | basic, intermediate | Quad.readNegative, plotNegative | (-3, -4) | GRADE | U, P, X | FULLY COVERED |
| C45 | new | Quadrant numbering I to IV | basic | Quad.quadrantFromPlot, signsFromQuadrant; lesson | III is (-, -) | GRADE | U, L | FULLY COVERED |
| C46 | new | Quadrant from a picture | basic | Quad.quadrantFromPlot | see C45 | GRADE | U | FULLY COVERED |
| C47 | new | Quadrant from signs; effect of a sign change | basic, intermediate | Quad.quadrantFromSigns, quadrantOfSignChange | (-, +) is II | GRADE | U | FULLY COVERED |
| C48 | new | Build a point in a quadrant | intermediate | Quad.pickInQuadrant (open: any point in the quadrant) | any point in IV | GRADE (rule `quadrant`) | U, P | FULLY COVERED |
| C49 | new | Axes and origin belong to no quadrant | basic | Quad.quadrantFromSigns (answer "none"), lesson | (0, 5) is in no quadrant | GRADE, `quadrantOf` returns 0 | U, L | FULLY COVERED |
| C50 | new | Classify a set of points by quadrant | intermediate | Quad.classifyPoints (choose all) | which points are in II | GRADE | U | FULLY COVERED |
| C51 | new | Contextual graphs with negative values | advanced | Read.contextGraph with the temperature context | temperature below zero | GRADE | U | FULLY COVERED |
| C52 | new | Lengths with negative endpoints | intermediate | Seg.lengthSignsZero; Quad.lengthNegative | A(-5, 2) B(-1, 2): 4 | GRADE | U | FULLY COVERED |
| C53 | new | Lengths crossing an axis (two parts and the whole) | intermediate | Seg.lengthSignsZero; Quad.lengthCross; lesson step "cross" | -3 to 4: 3 + 4 = 7 | GRADE | U, L | FULLY COVERED |
| C54 | new | Complete vertices across quadrants | advanced | Quad.completeAcross | rectangle over four quadrants | GRADE, BRUTE | U, X | FULLY COVERED |
| C55 | new | Perimeter and area of a rectangle spanning the axes | advanced | Quad.spanPerimArea | A(-3,3) B(4,3) C(4,-2): perimeter 24, area 35 | GRADE, SHOE | U | FULLY COVERED |
| C56 | new | Reverse distance tasks | intermediate, advanced | Quad.reverseDistance (all points with the two distances to the axes), lengthNegative | 3 from the y-axis and 2 from the x-axis: four points | GRADE, BRUTE | U | FULLY COVERED |
| C57 | new | Which quadrants a shape occupies (inside, not only vertices) | advanced | Quad.shapeQuadrants | a rectangle with vertices only in II and III may also cover I | GRADE; test uses fine-grid sampling for the independent answer | U, P | FULLY COVERED |
| C58 | new | Multi-constraint tasks | advanced | Quad.multiConstraint (choose all true statements), reverseDistance | rectangle with 3 vertices given | GRADE | U, P, X | FULLY COVERED |
| C59 | new (book gap) | Relations between the two coordinates of a point: equal / different, "x is k times y", "y larger or smaller by d", the quotient x / y, "the sum of the coordinates is 7", "y is 1 more than x" (textbook ch.2 ex 13, 20, 22) | basic, intermediate, advanced | Read.relCompare (fill-ins from a picture), relPlaceDerived (a point defined from two others), relPickPoint (any point on a stated relation), relWhichHold (which relations hold for a point), relFourPoints (3 or 4 different points on a relation), relWhichPoints (which listed points satisfy a relation, negatives included) in `coordRelationQuestions.ts` | "Mark a point where the y is 1 more than the x"; "write 4 points whose coordinates add up to 7" | GRADE by the new `relation` point rule (a x + b y = c) and the new `many` response mode: any point on the relation is right, nothing is compared with one stored answer; BRUTE over a half-step box in U | U, P, X | FULLY COVERED for linear relations of the kinds the book uses (equal, sum, difference, factor); NOT COVERED: relations the book does not use (products, squares), inequalities ("y larger than x" for a region), and a lesson step (see gaps 11 and 12) |
| ENG | new | Mathematical grading, constraint validation, equal scale, sound figures | engine | `planeModel.ts`, `question.ts`, `generatorKit.ts` | n/a | SOUND | U | FULLY COVERED |
| PED | new | Interactive lesson and independent practice per major gap | lessons | 3 lessons x 4 steps (drag, choose, fill squares, cross the axis), `lesson-to-practice` link | n/a | n/a | L, X | FULLY COVERED for segments, perimeter and area, quadrants; the reading unit has no lesson (see gaps) |

## Generated families
One list per activity and tier, as defined by the family arrays in the generators. Within a session the first pass through the tier's families runs in a seed-shifted order, after which families repeat at random.

| Unit | Basic | Intermediate | Advanced |
| --- | --- | --- | --- |
| Segments | segKind, countGrid, lengthCoords, lengthReversed | lengthSignsZero, lengthScaled, lengthFraction, equalLengths, missingCoordOne, segKind | endpointFromLength, allEndpoints, missingCoordAll, impossibleCount, compareNoCalc, displacement |
| Perimeter and area | sidesFromVertices, rectPerimeter, rectArea, squareBoth | rectilinearPerimeter, lShapeArea, fourthVertex, compareShapes, moveVertex, unitsOf | missingFromArea, constructRectangle, constructSquare, equalAreaDiffPerim, multiStep, contextGarden |
| Four quadrants | quadrantFromSigns, quadrantFromPlot, signsFromQuadrant, readNegative, plotNegative | classifyPoints, pickInQuadrant, lengthNegative, lengthCross, quadrantOfSignChange, readNegative | completeAcross, spanPerimArea, reverseDistance, shapeQuadrants, multiConstraint, reverseCross |
| Reading the plane | validAxes, missingTick, pointsOnAxes, commonCoord, xVsY, relCompare | readSparse, readFraction, missingCoordinate, compareCoords, scaleRead, tableToPoints, relPlaceDerived, relPickPoint, relWhichHold | insideOutside, polygonVertices, completeRectSparse, completeTriangle, contextGraph, matchDescription, relFourPoints, relWhichPoints |

## Mathematical and UI decisions
- Exact arithmetic. Every coordinate is a `Rational`. Points are compared by value. Decimal input is parsed to a rational, never compared as text.
- Sets and open constructions. "Give all" tasks are graded for the complete unordered set with separate messages for a missing and an extra point. "Build any" tasks are graded by properties. The tests recompute answers independently: shoelace area, brute-force search over the plane for endpoint sets, fine-grid sampling for quadrants occupied.
- No formula on diagonals. `segmentLength` returns null for a diagonal. No question asks for a diagonal length, slope, line equation or general polygon area.
- Equal scale. Every shape diagram uses one unit per grid square on both axes (tested with `hasEqualScale`). Only questions that are about scales (`scaleRead`, `contextGraph`, `validAxes`, `missingTick`) use unequal axes, and their axes carry titles or labels.
- Context graphs draw separate points only; they are never joined.
- No missing vertex is drawn on the figure before the answer; the reveal layer appears after answering.
- Hebrew RTL, LTR mathematics. The plane is `dir="ltr"`. Coordinates and equations inside Hebrew sentences are wrapped in left-to-right isolates (this was fixed after the screenshot review showed `x = -3` scrambling inside a Hebrew sentence; the isolates are now in the Hebrew fragment).
- Determinism. Four places originally shuffled with `.sort(() => random() - 0.5)`. That comparator is inconsistent, so the number of random draws differed between engines (Node versus Chromium) and later questions in a seeded session diverged. All four now use the seeded Fisher-Yates `shuffle`. This was found because the Playwright test, which generates the expected answers in Node, failed in Chromium on exactly those families.
- Tapping the plane never changes the mathematics: the tap snaps to the exact grid value and only fills the two number fields, which the student still submits.

## Tests and gates (local, this worktree)
- `npx tsc -b`: clean.
- `npx eslint .`: clean.
- `npx vitest run`: 172 files, 3108 tests, all passing (includes the new `coordinateUnits.test.ts` and `CoordinateUnitPages.test.tsx`, and the unchanged registry, route and i18n tests).
- `npm run build`: succeeds (the existing chunk-size warning only).
- `npx playwright test` (against `vite preview` of the production build): 155 tests, all passing, including the 31 in `e2e/coordinatePlane.spec.ts`.
- Pre-existing failures: none were seen, before or after the change.
- The new e2e file is `e2e/coordinatePlane.spec.ts`, not `e2e/coordinateSystem.spec.ts` as the brief says, because `coordinateSystem.spec.ts` already existed and covers the older activities.

## Visual review
Screenshots were taken at 360 x 800 (Hebrew and English) and 1280 x 900 (Hebrew) for every lesson step and for the first six questions of every unit and tier, then a sample was viewed: the construct-a-rectangle question, the tap-to-plot question, the context graph, the validAxes question, the multi-constraint question in English, the desktop layout, and three lesson steps. One real defect was found and fixed (unisolated equations in Hebrew prose). Limits: not every one of the roughly 290 screenshots was individually viewed; the English 1280 layout and the signed-in views were not checked visually. Small known cosmetic point: near the origin the `-1` tick labels of the two axes sit close to the `0` label.

## Gaps and deferred items (honest)
1. Source unavailable when the original units were written. Textbook alignment of the original families is UNVERIFIED. The relation families (C59) were built from the textbook pages themselves.
2. The reading unit (`/read-the-plane`) has practice only, no interactive lesson. The old `meetTheAxes` and `coordinateVocabulary` activities cover the basic ideas, but were not re-audited.
3. C22 (connect points in a stated order) is only partially covered: students read vertices in order but never draw a path.
4. C09 (infer a missing coordinate from a stated constraint) is covered for simple constraints (shared x or y, a given length). Relations between the two coordinates are now covered separately by C59.
5. C05 (construct a valid coordinate system) is covered only as judging validity, not as building axes.
6. C18 is covered table-to-point; point-to-table by typing a full table is not asked.
7. C24 covers right triangles with legs along the axes only, as the spec limits the scope to explicit constraints.
8. C38 covers rectangles and L-shapes, as the spec limits the scope (no general polygon area).
9. Signed-in persistence of the new activities (progress, personal bests) uses the shared training engine and was not verified against a live backend. Guest play is what the tests exercise.
10. The old twelve coordinate activities were kept as they are and were not audited question by question (see Audit).

## Coordinate relations (C59): book terms, shared-code changes and open items
The textbook pages (chapter 2, book pp. 12, 15 and 16, read from the scans) were used for the families. Book exercises and what is generated: ex 13 (fill-ins "x of A is equal to / different from y of A", "x of B is 4 / 1/2 / 2 times y of B", "y of D is larger / smaller by 2 than y of C", the quotient of x by y) is `relCompare`; ex 20 (C has the x of B and a y that is twice the y of A) is `relPlaceDerived`; ex 22 (four points whose x equals y; whose coordinates add up to 7; whose y is larger by 1 than x) is `relPickPoint` and `relFourPoints`. `relWhichHold` and `relWhichPoints` are the decide-which-points-satisfy-it tasks. The book's ex 22 asks the student to draw their own axes; here the plane is given and the points are tapped or typed.
- Shared code, additive: a `relation` rule in `PointRule` (`a x + b y = c`, exact rationals); a `many` mode in `PointsResponse` ("give `count` different points that all meet the rule"; duplicates and a wrong count have their own messages); the points control, the test driver and the generator soundness check accept it; `isolateRuns` also covers the `coordRelation.` copy so equations like `3 ÷ 2 = 3/2` do not scramble in Hebrew.
- New copy only in `coordRelation.json` (he and en). The relation phrase is a separate string passed as a prompt ref, so one sentence serves every relation.
- Terminology. The new Hebrew copy uses the book's words: "שיעורי הנקודה", "שיעור ה-x", "שיעור ה-y", "זוג סדור", "סכום", lowercase x and y. The existing coordinate copy was not rewritten and still differs: `coordUnit.*` (the four G7A-01 activities) says "קואורדינטה / קואורדינטות" (about 88 places, including the shared input labels and the hints `coordUnit.common.typeHint` and `tapHint` shown on every point question, also on the new ones), and the old twelve activities use "שיעור" with uppercase X and Y. A student will therefore see "קואורדינטות" on the answer fields of a relation question whose prompt says "שיעורי הנקודה". Aligning `coordUnit.*` to the book is a separate copy task (gap 11).
11. Open: align the existing `coordUnit.*` Hebrew copy (and the shared input labels and hints) with the book's "שיעור הנקודה / זוג סדור".
12. Open: no lesson step for relations. The reading unit has no lesson and adding one would need a new route and game id; each question's explanation carries the arithmetic check instead (for example `3 + 4 = 7`).
13. Open: the book's difficulty descriptions on the reading practice page (`coordUnit.read.difficulty.*`) were not edited and do not mention the relation tasks.
14. Open: the book's ex 22 "draw your own axes and mark the points" and inequality regions (for example "all points where y is larger than x") are not covered.

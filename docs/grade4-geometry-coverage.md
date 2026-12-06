# Grade 4 Geometry — coverage matrix

Part A is generated from the real question generators (60 seeds × 20 questions per level). `✔ (n)` = declared for that level AND generated n times; `–` = not offered. Declared-but-never-generated and generated-but-undeclared were both checked: none.

Every generated question passes `assertQuestionIsSound` (an impossible answer is rejected with an explanation; the stated solution is accepted) and is played through the real UI in `src/pages/__tests__/Geo4*.test.tsx`. Geometry is validated from coordinates (`src/geometry4/math.ts`), never by comparing to a template.

## A. Question families

| Unit | Family | Skill | Interaction | Basic | Intermediate | Advanced |
|---|---|---|---|---|---|---|
| 1 Concepts (מושגי יסוד) | matchDefinition | Match each concept name to its definition | match | ✔ (135) | ✔ (81) | ✔ (80) |
| 1 Concepts (מושגי יסוד) | matchIllustration | Match each concept name to its drawing | match | – | ✔ (72) | ✔ (81) |
| 1 Concepts (מושגי יסוד) | identifyObject | Identify a point, a segment, a ray or a line in a drawing | choice | ✔ (129) | – | – |
| 1 Concepts (מושגי יסוד) | identifyByDescription | Choose the drawing that fits a description (endpoints, direction) | choice | – | ✔ (75) | – |
| 1 Concepts (מושגי יסוד) | tapVertex | Tap a vertex of a polygon (a point on a side or inside is not a vertex) | select | ✔ (131) | – | – |
| 1 Concepts (מושגי יסוד) | selectSide | Tap a side of a polygon (any side, or a named side) | select | ✔ (135) | – | – |
| 1 Concepts (מושגי יסוד) | selectAllVertices | Tap all the vertices of a polygon among other marked points | select | – | ✔ (74) | – |
| 1 Concepts (מושגי יסוד) | angleVertex | Tap the vertex of an angle drawn with two rays | select | ✔ (130) | – | – |
| 1 Concepts (מושגי יסוד) | armsOfAngle | Select the two sides (arms) that form a marked angle of a polygon | select | – | ✔ (79) | – |
| 1 Concepts (מושגי יסוד) | rightAngleChoice | Choose the drawing that shows a right angle | choice | ✔ (131) | – | – |
| 1 Concepts (מושגי יסוד) | angleKind | Say whether an angle is acute, right or obtuse | choice | ✔ (141) | ✔ (75) | – |
| 1 Concepts (מושגי יסוד) | angleKindSelectAll | Tap all the acute / right / obtuse angles of a polygon | select | – | ✔ (76) | ✔ (81) |
| 1 Concepts (מושגי יסוד) | lineRelation | Say whether two lines are parallel, perpendicular, or cross without a right angle | choice | ✔ (136) | – | – |
| 1 Concepts (מושגי יסוד) | isPolygon | Choose the figure that is (or is not) a polygon | choice | ✔ (132) | ✔ (75) | – |
| 1 Concepts (מושגי יסוד) | selectAllPolygons | Tap all the polygons among four figures (open, curved and self-crossing figures are not polygons) | select | – | ✔ (77) | ✔ (84) |
| 1 Concepts (מושגי יסוד) | diagonalSelect | Tap the diagonal among sides and a segment that ends in the middle of a side | select | – | ✔ (75) | – |
| 1 Concepts (מושגי יסוד) | allDiagonals | Tap all the diagonals drawn in a polygon (sides and a mid-side segment are distractors) | select | – | – | ✔ (79) |
| 1 Concepts (מושגי יסוד) | sideOrDiagonal | Say whether the segment joining two named points is a side, a diagonal, or neither | choice | – | ✔ (72) | ✔ (80) |
| 1 Concepts (מושגי יסוד) | perimeterAreaPicture | Choose the drawing that shows the perimeter (or the area) | choice | – | ✔ (67) | – |
| 1 Concepts (מושגי יסוד) | perimeterAreaWord | Name what a picture shows: perimeter (path around), area (inside) or diagonal | choice | – | ✔ (81) | – |
| 1 Concepts (מושגי יסוד) | pickParallel | Tap the two parallel lines among three lines | select | – | ✔ (74) | – |
| 1 Concepts (מושגי יסוד) | pickPerpendicular | Tap the two perpendicular lines among three lines | select | – | ✔ (75) | – |
| 1 Concepts (מושגי יסוד) | parallelToGiven | Tap all the lines parallel to a given line (others cross at other angles) | select | – | – | ✔ (80) |
| 1 Concepts (מושגי יסוד) | perpendicularToGiven | Tap all the lines perpendicular to a given line (others cross at other angles) | select | – | – | ✔ (77) |
| 1 Concepts (מושגי יסוד) | definitionOfShown | Choose the definition that describes the figure shown | choice | – | – | ✔ (76) |
| 1 Concepts (מושגי יסוד) | judgeStatement | Decide whether a statement about a concept is true or false | choice | – | – | ✔ (79) |
| 1 Concepts (מושגי יסוד) | correctAngleClaim | A student misnamed an angle: choose the correct kind | choice | – | – | ✔ (88) |
| 1 Concepts (מושגי יסוד) | correctShapeClaim | A student misnamed a polygon: choose the correct name | choice | – | – | ✔ (79) |
| 1 Concepts (מושגי יסוד) | matchPolygonName | Match the names triangle, quadrilateral, pentagon, hexagon to figures | match | – | ✔ (72) | ✔ (75) |
| 1 Concepts (מושגי יסוד) | matchTriangleSides | Match equilateral, isosceles (not equilateral) and scalene triangles using equal-side marks | match | – | – | ✔ (81) |
| 1 Concepts (מושגי יסוד) | matchTriangleAngles | Match acute, right and obtuse triangles to drawings | match | – | – | ✔ (80) |
| 2 Lines (ישרים מקבילים ומאונכים) | select-parallel-pair | Select the two segments that are parallel in a figure of four segments (horizontal, vertical and rotated figures). | select | ✔ (300) | – | – |
| 2 Lines (ישרים מקבילים ומאונכים) | select-perpendicular-pair | Select the two segments that are perpendicular in a figure of four segments (horizontal, vertical and rotated figures). | select | ✔ (300) | – | – |
| 2 Lines (ישרים מקבילים ומאונכים) | classify-pair | Classify two lines as parallel, perpendicular, or crossing without a right angle (any orientation). | choice | ✔ (300) | – | – |
| 2 Lines (ישרים מקבילים ומאונכים) | right-angle | Decide whether two lines meet at a right angle (perpendicular) or cross at another angle. | choice | ✔ (300) | – | – |
| 2 Lines (ישרים מקבילים ומאונכים) | select-all-parallel-to-given | Select ALL segments that are parallel to a named segment in a diagram of several segments that need not touch. | select | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | select-all-perpendicular-to-given | Select ALL segments that are perpendicular to a named segment in a diagram of several segments that need not touch. | select | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | count-parallel-pairs | Count every pair of parallel segments in a diagram of several segments (segments need not touch). | count | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | count-perpendicular-pairs | Count every pair of perpendicular segments in a diagram of several segments (segments need not touch). | count | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | polygon-parallel-sides | Select ALL sides of a polygon (rectangle, parallelogram, trapezoid, L-shape, pentagon...) that are parallel to a named side. | select | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | polygon-perpendicular-sides | Select ALL sides of a polygon (rectangle, parallelogram, trapezoid, L-shape, pentagon...) that are perpendicular to a named side. | select | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | parallel-different-lengths | Find the parallel pair when the parallel segments have clearly different lengths. | choice | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | offset-parallel | Decide whether two staggered (offset) segments are parallel; parallel segments need not sit opposite each other. | choice | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | supporting-lines | Classify the lines that contain two separate segments, even when those lines meet outside the visible segments. | choice | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | classify-touching | Classify two segments that touch at an end (L, T and V shapes) as parallel, perpendicular or neither. | choice | – | ✔ (120) | – |
| 2 Lines (ישרים מקבילים ומאונכים) | draw-parallelSegment | Draw any segment that is parallel to a given segment on a point grid. | grid | – | – | ✔ (173) |
| 2 Lines (ישרים מקבילים ומאונכים) | draw-perpendicularSegment | Draw any segment that is perpendicular to a given segment on a point grid. | grid | – | – | ✔ (167) |
| 2 Lines (ישרים מקבילים ומאונכים) | draw-through-point | Draw a segment through point P that is parallel or perpendicular to a given segment (any valid answer). | grid | – | – | ✔ (169) |
| 2 Lines (ישרים מקבילים ומאונכים) | complete-quadrilateral | Add the fourth vertex so a quadrilateral has a parallel (or perpendicular) pair of sides; every valid point is accepted. | grid | – | – | ✔ (175) |
| 2 Lines (ישרים מקבילים ומאונכים) | build-quadrilateral | Construct a quadrilateral meeting several parallel / perpendicular requirements at once on a point grid; every valid shape is accepted. | grid | – | – | ✔ (168) |
| 2 Lines (ישרים מקבילים ומאונכים) | true-false | Decide whether a statement about parallel and perpendicular lines is true or false (ideas and figure-based claims). | choice | – | – | ✔ (172) |
| 2 Lines (ישרים מקבילים ומאונכים) | counterexample | Choose the picture that shows a claim about parallel/perpendicular lines is wrong (counterexample). | choice | – | – | ✔ (176) |
| 3 Polygons (מצולעים) | isPolygon | Decide whether a single figure is a polygon (closed, straight sides, no crossing), including irregular and dented polygons. | choice | ✔ (201) | ✔ (96) | – |
| 3 Polygons (מצולעים) | countSides | Count the sides of a rotated polygon, including irregular and dented ones. | count | ✔ (199) | ✔ (95) | – |
| 3 Polygons (מצולעים) | countVertices | Count the vertices (corners) of a rotated polygon, including irregular and dented ones. | count | ✔ (200) | ✔ (99) | – |
| 3 Polygons (מצולעים) | nameFromFigure | Name a polygon from the number of its sides (triangle … octagon), also when it is irregular or has an inward corner. | choice | ✔ (202) | ✔ (95) | – |
| 3 Polygons (מצולעים) | nameFromNumber | Give the name of a polygon from its number of sides (no figure). | choice | ✔ (202) | – | – |
| 3 Polygons (מצולעים) | selectType | Tap the polygon with a named number of sides among four different polygons. | select | ✔ (196) | – | – |
| 3 Polygons (מצולעים) | selectAllPolygons | Select ALL the polygons in a mixed set of figures (irregular, dented, open and self-crossing ones). | select | – | ✔ (94) | ✔ (154) |
| 3 Polygons (מצולעים) | selectAllSides | Select ALL the polygons that have a given number of sides among six mixed polygons. | select | – | ✔ (102) | – |
| 3 Polygons (מצולעים) | selectConcave | Select ALL polygons that have a corner pointing inward; they are still polygons. | select | – | ✔ (106) | – |
| 3 Polygons (מצולעים) | whichIsPolygon | Choose the one polygon among four figures: three non-polygons (open, crossing, curved, disconnected) and one irregular or dented polygon. | choice | – | ✔ (100) | ✔ (149) |
| 3 Polygons (מצולעים) | verbalDescription | Pick the figure that matches a verbal description (number of sides, inward or outward corners). | select | – | ✔ (104) | – |
| 3 Polygons (מצולעים) | sidesAndVertices | Use the fact that a polygon has as many vertices as sides, given a name or only one of the two numbers. | count | – | ✔ (101) | – |
| 3 Polygons (מצולעים) | squareRect | Use tick marks and right-angle markers to tell a square, a rectangle that is not a square, and another quadrilateral. | choice | – | ✔ (105) | – |
| 3 Polygons (מצולעים) | selectRectSquare | Select ALL the rectangles (or ALL the squares) among six quadrilaterals; every square is also a rectangle. | select | – | ✔ (103) | – |
| 3 Polygons (מצולעים) | constructNGon | Construct any polygon with a given number of sides on a point grid (validated from coordinates; every valid shape is accepted). | grid | – | – | ✔ (149) |
| 3 Polygons (מצולעים) | completeUnfinished | Finish an unfinished figure so it becomes a polygon with a given number of sides, keeping the sides already drawn. | grid | – | – | ✔ (151) |
| 3 Polygons (מצולעים) | constructWithProperty | Construct a polygon that satisfies several properties at once (number of sides, parallel sides, a right angle, an inward corner). | grid | – | – | ✔ (153) |
| 3 Polygons (מצולעים) | whyNotPolygon | Explain why a figure is not a polygon (open, crossing sides, curved, disconnected) and reject irrelevant reasons. | choice | – | – | ✔ (146) |
| 3 Polygons (מצולעים) | satisfiesDefinition | Check a proposed claim ("this figure is a pentagon") against the definition: is it a polygon, and does it have that many sides? | choice | – | – | ✔ (150) |
| 3 Polygons (מצולעים) | statementCorrection | Find the sentence that corrects a false statement about polygons (regular, dented, curved, open, crossing, sides = vertices, square vs rectangle). | choice | – | – | ✔ (148) |
| 4 Triangles (משולשים) | pickBySides | Identify an equilateral, isosceles or scalene triangle among three pictures | choice | ✔ (201) | – | – |
| 4 Triangles (משולשים) | pickByAngles | Identify an acute, right or obtuse triangle among three pictures | choice | ✔ (199) | – | – |
| 4 Triangles (משולשים) | nameSides | Classify one triangle by its sides (equilateral / isosceles / scalene) | choice | ✔ (200) | – | – |
| 4 Triangles (משולשים) | nameAngles | Classify one triangle by its angles (acute / right / obtuse) | choice | ✔ (202) | – | – |
| 4 Triangles (משולשים) | findEqualSides | Select the two equal sides of an isosceles triangle | select | ✔ (202) | – | – |
| 4 Triangles (משולשים) | findSpecialAngle | Select the right angle (or the obtuse angle) of a triangle | select | ✔ (196) | – | – |
| 4 Triangles (משולשים) | selectAll | Select ALL the triangles of one category among several (isosceles includes equilateral) | select | – | ✔ (120) | – |
| 4 Triangles (משולשים) | classifyRotated | Classify a turned triangle (by sides or by angles); turning never changes the kind | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | rotatedReference | The same triangle is shown marked and turned: classify the turned one (rotation does not change it) | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | classifyWithTicks | Classify a triangle by its sides using equal-length tick marks | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | classifyWithLengths | Classify a triangle by its sides from the given side lengths | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | classifyWithAngleMarks | Classify a triangle by its angles using angle markings (square right-angle marker, arcs with degrees) | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | baseAndLegs | Select the two legs (or the base) of an isosceles triangle | select | – | ✔ (120) | – |
| 4 Triangles (משולשים) | classifyBoth | Classify a triangle by BOTH its sides and its angles | choice | – | ✔ (120) | – |
| 4 Triangles (משולשים) | matchDescription | Match a verbal description (sides AND angles) to one of four triangles | select | – | ✔ (120) | – |
| 4 Triangles (משולשים) | matrixPlace | Place triangles into the sides x angles table (tap a triangle, then a box) | matrix | – | ✔ (120) | – |
| 4 Triangles (משולשים) | matrixComplete | Complete the double classification table with five triangles | matrix | – | – | ✔ (120) |
| 4 Triangles (משולשים) | combinationPossible | Decide whether a triangle with a given side kind and angle kind can exist | choice | – | – | ✔ (120) |
| 4 Triangles (משולשים) | whichImpossible | Find the one combination of side kind and angle kind that no triangle can have | choice | – | – | ✔ (120) |
| 4 Triangles (משולשים) | countPossible | Investigate the table: how many boxes can hold a real triangle? | count | – | – | ✔ (120) |
| 4 Triangles (משולשים) | constructBySides | Construct on a grid a triangle with a given side classification (any valid example) | grid | – | – | ✔ (120) |
| 4 Triangles (משולשים) | constructByAngles | Construct on a grid a triangle with a given angle classification (any valid example) | grid | – | – | ✔ (120) |
| 4 Triangles (משולשים) | constructBoth | Construct on a grid a triangle that has a given side kind AND a given angle kind (any valid example) | grid | – | – | ✔ (120) |
| 4 Triangles (משולשים) | statement | Decide whether a statement about triangle kinds is true or false | choice | – | – | ✔ (120) |
| 4 Triangles (משולשים) | counterexample | Select the triangle(s) that prove a false statement wrong (counterexamples) | select | – | – | ✔ (120) |
| 4 Triangles (משולשים) | correctClassification | Check a classmate's classification and correct it when it is wrong | choice | – | – | ✔ (120) |
| 5 Diagonals (אלכסונים) | identify-diagonal | Pick, among a few named segments of a polygon, the one that is a diagonal (the others are sides). | choice | ✔ (240) | – | – |
| 5 Diagonals (אלכסונים) | side-or-diagonal | Decide whether the segment joining two named vertices is a side or a diagonal (including the first and last vertex). | choice | ✔ (240) | – | – |
| 5 Diagonals (אלכסונים) | not-a-diagonal | Among three numbered segments in a polygon, find the one that is not a diagonal because it ends in the middle of a side. | choice | ✔ (240) | – | – |
| 5 Diagonals (אלכסונים) | diagonal-endpoints | Read which two vertices a drawn diagonal joins (letter order does not matter: AC = CA). | choice | ✔ (240) | – | – |
| 5 Diagonals (אלכסונים) | triangle-diagonals | Decide whether a polygon (often a triangle) has any diagonal at all. | choice | ✔ (240) | – | – |
| 5 Diagonals (אלכסונים) | select-all-diagonals | Select all diagonals among the segments shown (sides and segments that end in the middle of a side are not diagonals). | select | – | ✔ (135) | – |
| 5 Diagonals (אלכסונים) | rotated-diagonals | Select all diagonals among the segments of a polygon that is turned to a tilted position. | select | – | ✔ (129) | – |
| 5 Diagonals (אלכסונים) | draw-one-diagonal | Draw exactly one diagonal of a polygon by tapping two vertices (adjacent vertices are allowed and explained). | draw | – | ✔ (131) | – |
| 5 Diagonals (אלכסונים) | draw-from-vertex | Draw one diagonal that starts at a specified vertex. | draw | – | ✔ (135) | – |
| 5 Diagonals (אלכסונים) | draw-all-from-vertex | Draw ALL the diagonals that start at a specified vertex (complete-set validation). | draw | – | ✔ (130) | – |
| 5 Diagonals (אלכסונים) | draw-missing-diagonal | Complete a partly drawn figure: all diagonals but one are drawn; draw the missing one. | draw | – | ✔ (131) | – |
| 5 Diagonals (אלכסונים) | which-diagonal-missing | Name the one diagonal that is still missing from a partly drawn polygon. | choice | – | ✔ (141) | – |
| 5 Diagonals (אלכסונים) | count-displayed-diagonals | Count the diagonals that are drawn (ignoring the sides and a segment that ends in the middle of a side). | count | – | ✔ (136) | – |
| 5 Diagonals (אלכסונים) | horizontal-vertical-diagonal | Draw a horizontal or a vertical diagonal (a diagonal does not have to be slanted; a horizontal side is still not a diagonal). | draw | – | ✔ (132) | – |
| 5 Diagonals (אלכסונים) | draw-all-diagonals | Draw ALL the diagonals of a polygon (complete-set validation; no duplicates, no sides). | draw | – | – | ✔ (94) |
| 5 Diagonals (אלכסונים) | count-all-diagonals | Work out how many different diagonals a polygon has (each counted once; AC = CA). | count | – | – | ✔ (97) |
| 5 Diagonals (אלכסונים) | concave-outside-select | In a concave polygon with all its diagonals drawn, select the diagonals that go outside the polygon (they are still diagonals). | select | – | – | ✔ (86) |
| 5 Diagonals (אלכסונים) | concave-draw-all | Draw all the diagonals of a concave polygon; diagonals that run outside the polygon are accepted and explained. | draw | – | – | ✔ (92) |
| 5 Diagonals (אלכסונים) | external-vs-invalid | Tell an external diagonal of a concave polygon from segments that are not diagonals (ending mid-side, or at a point that is not a vertex). | choice | – | – | ✔ (94) |
| 5 Diagonals (אלכסונים) | growth-sequence | Investigate how the number of diagonals grows as vertices are added: continue the table 0, 2, 5, ... (the formula is never required). | count | – | – | ✔ (89) |
| 5 Diagonals (אלכסונים) | growth-pattern | Describe the pattern when vertices are added: the number of diagonals goes 0, 2, 5, 9 (the jumps grow). | choice | – | – | ✔ (93) |
| 5 Diagonals (אלכסונים) | compare-counts | Compare the number of diagonals of two polygons (more vertices means more; equal vertices means equal, whatever the shape). | choice | – | – | ✔ (94) |
| 5 Diagonals (אלכסונים) | true-false | Decide whether a statement about diagonals is true or false (diagonals inside/outside, adjacent vertices, triangles, AC = CA, counts). | choice | – | – | ✔ (91) |
| 5 Diagonals (אלכסונים) | why-triangle-none | Explain why a triangle has no diagonals (every pair of vertices is already a side), rejecting size/equal-sides/right-angle misconceptions. | choice | – | – | ✔ (93) |
| 5 Diagonals (אלכסונים) | find-wrong-segment | Spot the incorrect construction: among segments someone drew as diagonals, tap the one that is not a diagonal. | select | – | – | ✔ (97) |
| 5 Diagonals (אלכסונים) | complete-the-drawing | Complete a partly drawn pentagon: draw every diagonal that is still missing (complete-set validation of the remaining ones). | draw | – | – | ✔ (88) |
| 5 Diagonals (אלכסונים) | correct-the-claim | Find and correct a wrong claim about diagonals (a side called a diagonal, AC and CA counted twice, a triangle with a diagonal). | choice | – | – | ✔ (92) |


### Interaction mix
- 1 Concepts (מושגי יסוד): 31 families; interaction types per level — basic: choice/match/select; intermediate: choice/match/select; advanced: choice/match/select
- 2 Lines (ישרים מקבילים ומאונכים): 21 families; interaction types per level — basic: choice/select; intermediate: choice/count/select; advanced: choice/grid
- 3 Polygons (מצולעים): 20 families; interaction types per level — basic: choice/count/select; intermediate: choice/count/select; advanced: choice/grid/select
- 4 Triangles (משולשים): 26 families; interaction types per level — basic: choice/select; intermediate: choice/matrix/select; advanced: choice/count/grid/matrix/select
- 5 Diagonals (אלכסונים): 27 families; interaction types per level — basic: choice; intermediate: choice/count/draw/select; advanced: choice/count/draw/select


## B. Requirement-level status

Statuses: FULLY COVERED / PARTIALLY COVERED / NOT COVERED / UNVERIFIED. "Tests" = unit/property tests under `src/geometry4/__tests__` and page tests under `src/pages/__tests__/Geo4*`; E2E = `e2e/geometry4.spec.ts`.

| Requirement | Where | Status | Notes / limitations |
|---|---|---|---|
| Five independent units, lesson + practice each, hub under Grade 4 | `Geometry4Page`, routes `/grade/4/geometry/*` | FULLY COVERED | E2E checks hub and both links per unit. No gating between units. |
| Basic/Intermediate/Advanced, 5/10/20 questions, no timed challenge, no Regular/Game selector | `defineGeo4Activity` | FULLY COVERED | Tests assert the setup screen. |
| Unit 1 concept library: all 17 concepts + polygon/triangle names, definition, example, non-example, demos | `ConceptLibrary`, `ConceptDemos` | FULLY COVERED (content) / UNVERIFIED (Hebrew wording by a native teacher) | Perimeter/area are introductory only, as specified. |
| Unit 1 practice families (match, identify, tap vertex, select side, angle parts, angle kinds, polygon, diagonal vs side, area vs perimeter, parallel/perpendicular) | `units/concepts` (31 families) | FULLY COVERED | Match uses the new tap-to-pair block. |
| Unit 2 demos (rotate parallel pair, change distance, rotate to 90° with marker, extend segments, polygon sides) | `LinesDemos` | PARTIALLY COVERED | Sliders/buttons instead of pointer-drag (keyboard- and touch-friendly); marker appears only at exactly 90° (tested at 89°/91°). |
| Unit 2 identify/classify/select-all/polygon sides/different lengths/offset/supporting lines | `units/lines` | FULLY COVERED | "Select all PAIRS" is implemented as "select all segments parallel/perpendicular to a given one" plus count families, because select mode picks objects, not pairs. |
| Unit 2 constructions (parallel/perpendicular, through a point, complete polygon, multi-constraint) | `construct.ts`, grid response | FULLY COVERED | Exhaustively checked over all 6561 grid point pairs; all valid answers accepted. Feedback on the student's own grid drawing is text-only (canvas cannot mark student grid points). |
| Unit 3 vocabulary, examples, non-examples (open, circle, crossing, disconnected), concave | `units/polygons`, `PolygonDemos` | FULLY COVERED | Circle is the only curved non-example (no arc primitive). |
| Unit 3 construction validation (closed, no zero sides/self-intersection/overlap/redundant collinear; all valid solutions accepted) | `validatePolygon`, `gridTasks.ts` | FULLY COVERED | Per-problem feedback; property-tested with random alternative valid polygons. |
| Unit 3 squares/rectangles from properties (light) | `squareRect`, `selectRectSquare` | FULLY COVERED | No full quadrilateral taxonomy, per scope. |
| Unit 4 classification by sides and by angles, base/legs, rotated, markings | `units/triangles` (26 families) | FULLY COVERED | Rotation/orientation variety, no near-90°/near-equal items — tested. |
| Unit 4 double-classification matrix, possible/impossible, tap alternative | `MatrixBlock`, `matrixPlace/Complete`, `combinationPossible` | FULLY COVERED (tap) / PARTIALLY (drag) | Native drag-and-drop exists but was only exercised through the tap path in tests. Impossible cells never shown in matrix practice. |
| Unit 4 inclusive vs exclusive convention | wording + `statements.ts` | FULLY COVERED | Inclusive answers never marked wrong (tested). |
| Unit 4 construction | `constructBySides/ByAngles/Both` | PARTIALLY COVERED | Equilateral cannot exist on a square grid, so it is never requested in construction; covered by choice questions and the lesson. |
| Unit 5 student-drawn diagonals (draw one / from a vertex / all from a vertex / all / missing / complete) | `DrawBlock`, `units/diagonals` | FULLY COVERED | Practice never blocks adjacent vertices; undo and reset present. |
| Unit 5 validation (adjacency incl. first/last, AC=CA, duplicates, concave external diagonals, triangle has none) | `grading.ts`, `math.ts` | FULLY COVERED | Missing segments are named in text and the endpoints marked; the canvas cannot draw a missing segment. |
| Unit 5 discovery of how counts grow | lesson step 9, `growth-*` families | FULLY COVERED | No formula shown to students. |
| Shared canvas: points, lines, rays, segments, polygons, angle arcs, right-angle markers, equal ticks, parallel marks, grid, highlights, feedback | `GeoCanvas` | FULLY COVERED | |
| Selection / construction / classification components | `GeoCanvas` modes, `DrawBlock`, `GridBlock`, `MatchBlock`, `MatrixBlock` | FULLY COVERED | |
| Mobile 360–430px, tablet, desktop; RTL/LTR; no horizontal scroll; no label overlap/clipping; ≥40px controls | browser audit | FULLY COVERED for the pages audited | Audited: hub, every lesson (sampled steps) and 3–4 sampled questions per level per unit, 3 viewports × 2 languages. Not every generated question was viewed. |
| Colour is not the only cue; reduced motion; keyboard | `GeoCanvas.css`, blocks | PARTIALLY COVERED | Glyphs ✓ ✕ ＋ and dashed styles; keyboard via buttons; no screen-reader audit was run. |
| No exam wording | i18n tests | FULLY COVERED | Tests scan copy. |
| Progress tracking / results / guest practice | `TrainingActivityScreen` | UNVERIFIED | Uses the existing engine and is exercised in page tests; Supabase persistence was not exercised. |
| Official curriculum PDF cross-check | – | NOT COVERED | The Ministry PDF was not fetched; coverage follows the written specification. |
| Native-speaker review of Hebrew | – | UNVERIFIED | Child-level Hebrew was written by the model. |

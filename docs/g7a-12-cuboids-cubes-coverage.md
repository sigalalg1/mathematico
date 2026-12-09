# G7A-12 Cuboids and cubes: coverage

Branch `feature/g7a-12-cuboids-cubes`, worktree `/Users/salgranaty/gitlab/mathematico-g7a-12`. Not pushed.

## Source

The textbook PDFs and the teacher guide were not available. Status: **source unavailable**. The scope follows the task spec only; the textbook chapter 34 (pages 381 to 402) scope and its notation are **UNVERIFIED**. Practice examples are original. Units are cm, cm² and cm³ (m, m² and m³ in a few conversion questions).

## What was built

Four topics, each with a short interactive lesson (3 steps) and a practice activity, plus a mixed review. Practice has three tiers and 5/10/20 questions, no timed challenge.

| Topic | Lesson route | Practice route |
| --- | --- | --- |
| V1 Cuboid and cube | `/grade/7/geometry/cuboid-and-cube-lesson` | `cuboid-and-cube` |
| V2 Nets | `cuboid-nets-lesson` | `cuboid-nets` |
| V3 Surface area | `cuboid-surface-area-lesson` | `cuboid-surface-area` |
| V4 Volume | `cuboid-volume-lesson` | `cuboid-volume` |
| Mixed review | none | `cuboids-cubes-review` |

Game ids: `cuboidSolidLesson`, `cbSolid`, `cuboidNetLesson`, `cbNet`, `cuboidSurfaceLesson`, `cbSurface`, `cuboidVolumeLesson`, `cbVolume`, `cbReview`. Practice game ids equal the unit ids so the training registry resolves them.

## Design decisions

- A 3D model (`src/signedNumbers/solids/solidModel.ts`) draws a cuboid with an orthographic yaw/pitch camera. A face is visible by a normal dot viewer test; an edge is hidden when no neighbouring face is visible, and hidden edges are dashed. `SolidView` renders boxes, stacks of unit cubes (painter order) and nets.
- Net validator: `checkBoxNet` rolls a box over the net; `foldNet3D` is an independent integer 3D fold. Tests check that they agree on thousands of random nets. All 35 hexominoes are enumerated: exactly 11 fold into a cube and 24 do not. Cuboid nets are built by rolling over hexomino patterns, and dimension mismatches (wrong size, shifted face) are detected.
- Surface and volume of glued, cut-corner, cut-out and painted-cube solids are counted from unit voxels inside the generators and asserted against the formulas.
- Every question passes `assertQuestionIsSound` (which also checks the figure labels against the model, view clarity, overlaps and plan against cubes), a graded canonical answer, and a trap-not-correct check, over thousands of seeds per unit.
- Lessons use buttons, chips, a fold slider and tappable parts of the drawing instead of free dragging. Fold animation is driven by `foldCorners`.
- Hebrew copy isolates math and unit runs left to right (`isolateRuns`, extended to `cuboidUnit.` keys, and a value with its unit is kept as one run so a right-to-left line never shows `cm 5`). Figures are always `dir="ltr"`.
- Shared files touched additively: `question.ts`, `generatorKit.ts`, `SignedQuestionView.tsx`, `isolateRuns.ts`, `games.ts`, `registry.ts`, `App.tsx`.

## Status

| Area | Status |
| --- | --- |
| V1 faces, edges, vertices, hidden parts, parallel edges, opposite faces, the cube as a special cuboid, edge totals | FULLY |
| V2 cube nets (all 11), invalid hexominoes with reasons, opposite faces, cuboid nets with dimensions, glued edges, dice | FULLY |
| V3 surface area of cuboid and cube, open box, paint, missing edge, algebraic form, scaling, compare, composite and cut solids | FULLY |
| V4 volume by layers, V = abc, litres and ml, packing, hidden cubes, composite, scaling, painted cubes, cut-outs, reverse building | FULLY |
| Nets of solids other than cuboids and cubes (prisms, pyramids) | NOT COVERED (out of scope per spec) |
| Lessons with free-drag rotation of the solid | PARTIAL (turn button, from above and below, and tap targets) |
| Water level, pouring and displacement (ch. 34 D, ex. 35, 43-46): height of water from volume and base, litres and the cubic decimetre (1 litre = 1 dm³ = 1000 cm³), stone dropped into a tank (level before and after), pouring one tank into another, a tap filling at litres per minute. Families `levelFromVolume`, `levelLitres`, `dm3Convert`, `displacement`, `pourBetween`, `fillRate` in cbVolume and the review; the tank is drawn with the water at its true level (new `water` option of the box figure); copy in `geomWater.json`; tests in `geomContextUnits.test.ts` | FULLY for these contexts (stone is drawn as a symbol only; objects other than a fully submerged stone are not covered) |
| Cubic-unit and capacity conversions | m3, cm3, dm3, litres, ml covered |
| Free-text justification | NOT COVERED |
| Hebrew copy reviewed by a native teacher | UNVERIFIED |
| Textbook chapter 34, pages 381 to 402, scope and notation | UNVERIFIED |

## Tests

- `src/signedNumbers/__tests__/solidModel.test.ts`, `solidUnits.test.ts`
- `src/pages/__tests__/CuboidUnitPages.test.tsx`
- `src/components/signedNumbers/__tests__/isolateRuns.test.ts`
- `e2e/cuboidsCubes.spec.ts` (40 tests)

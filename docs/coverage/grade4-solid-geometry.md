# Grade 4 solid (3D) geometry: coverage index (G4G-06 to G4G-08)

Cumulative file for the Grade 4 3D tasks. It extends, and does not overwrite, `docs/coverage/grade4-planar-geometry.md`
(planar tasks G4G-01 to G4G-05). No Grade 4 textbook scans exist: page ranges are curriculum anchors and source coverage is
**UNVERIFIED**. Shared infrastructure is common with Grade 7 (G7A-12, `docs/g7a-12-cuboids-cubes-coverage.md`).

## Task status

| Task | Topic | Status |
|---|---|---|
| G4G-06 | Cuboids, cubes, dimensions and diagonals (pp. 139-149, 161-162, 164-165) | DONE (this file; details in `docs/coverage/G4G-06.md`) |
| G4G-07 | Nets and surface area | DONE (details in `docs/coverage/G4G-07.md`) |
| G4G-08 | Volume and unit cubes | not started |

## Shared 3D infrastructure (who owns what)

| Piece | Path | Added by |
|---|---|---|
| Exact box model, projection, visibility, nets, net validator, unit cubes | `src/signedNumbers/solids/solidModel.ts` | G7A-12 (Grade 7), reused unchanged |
| Neutral cuboid topology, binary vertex ids, pair classification, panels, stacking, room placement | `src/geometry/solids/cuboid.ts`, barrel `src/geometry/solids/index.ts` | G4G-06 |
| SVG solid renderer (`SolidView`) with modes, selection by id, segments, unit grid | `src/components/signedNumbers/SolidView.tsx` | G7A-12, extended additively by G4G-06 |
| Interactive viewer `CuboidViewer` (viewpoints, drag, modes, selection with accessible buttons) | `src/components/solids/CuboidViewer.tsx` | G4G-06 |
| Geo4 `solid` response, `SolidSpec`, panels, room figure | `src/geometry4/question.ts`, `src/components/geometry4/units/cuboids/` | G4G-06 |
| Net engine: diagnosis, five-panel mode, hinge-tree 3D fold, cube rotations, colourings, slots, box-net enumeration; surface helpers | `src/geometry/solids/net.ts`, `surface.ts` | G4G-07 |
| `NetFigure`, `NetFolder` (fold animation), Geo4 `netslots` response, `NetSpec`/`CornerSpec` | `src/components/solids/`, `src/geometry4/question.ts` | G4G-07 |

For G4G-08: build on `solidModel` nets (`checkBoxNet`, `foldNet3D`, `unfoldOver`) and voxels (`voxelsOfBox`,
`exposedFaces`, `visibleVoxels`), draw them with `SolidView` (`nets`, `voxels` figures) and put new pure helpers in
`src/geometry/solids/`. Keep Grade 4 exercise level in the question files.

## G4G-06 rows (summary; full matrix in `docs/coverage/G4G-06.md`)

| Skill | Pages | Route | Evidence | Status |
|---|---|---|---|---|
| Cuboid-shaped objects; six panels that form a cuboid (multiplicities, squares) | 139-141 | `/grade/4/geometry/cuboids` (+ `/learn`) | `recogniseCuboid`, `panelsMakeBox`; `cuboid.test.ts` | FULL, source UNVERIFIED |
| Faces, edges, vertices; counts including hidden; select each type | 141-143 | same | `countParts`, `selectParts`, `hiddenParts`; viewer modes | FULL |
| Square faces: cube, 0, 2, 6; 3 and 4 impossible | 142-143 | same | `squareFaces`, `cubeOrNot`, `impossibleSquares`, `buildSquares` | FULL |
| Equal and parallel edges, three dimensions at a vertex, transfer, enough data | 144-146 | same | `equalEdges`, `transferLength`, `enoughData` | FULL |
| Stacking aligned cuboids; panels to dimensions; estimating; room placement | 147-149 | same | `stacking`, `panelsToDims`, `estimateDims`, `roomPlacement` | FULL (estimation ranges PARTIAL) |
| Diagonals: edge, face diagonal, body diagonal; four body diagonals; hidden vertices; no lengths | 161-162, 164-165 | `/grade/4/geometry/cuboid-diagonals` (+ `/learn`) | `classifyPair`, `pickSegment`, `allDiagonals`, `countDiagonals`, `diagonalFacts` | FULL |

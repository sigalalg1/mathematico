/**
 * The shared transformation engine (pure maths): exact rigid motions and symmetry for Grade 4 and Grade 7.
 *
 * - The exact motion model (translations, reflections in grid lines, quarter turns about a rational
 *   centre, polygon congruence, axes and turn symmetries of lattice polygons) was built for Grade 7
 *   (G7A-10, `src/signedNumbers/transform/motionModel.ts`). It is re-exported here, unchanged, so both
 *   grades import one engine from a neutral place.
 * - G4G-05 adds, additively: tolerance-based polygon symmetry for any outline (regular polygons,
 *   pinwheels, snowflakes), exact square-grid pattern symmetry and completion, and exact triangular-grid
 *   turns of 60 degrees.
 */
export {
  applyMotion,
  mapPoints,
  inverseOf,
  rotationCenter,
  motionsBetween,
  isAxis,
  symmetryAxes,
  turnSymmetries,
  cornerCentre,
  sameCycle,
  congruent,
  lineText,
  lineEnds,
  onLine,
  sameLine,
  type Motion,
  type MirrorLine,
  type Turns,
} from '../../signedNumbers/transform/motionModel';
export { pt, ptEq, type Pt } from '../../signedNumbers/plane/planeModel';
export * from './polygonSymmetry';
export * from './figures';
export * from './cellSymmetry';
export * from './triLattice';

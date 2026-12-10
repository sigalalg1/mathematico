import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { SHAPE_FAMILIES } from './shapes';
import { DIMENSION_FAMILIES } from './dimensions';
import { DIAGONAL_FAMILIES } from './diagonals';

/**
 * G4G-06. The cuboid unit: shapes, panels, faces / edges / vertices and square faces (shapes.ts), then edges, dimensions,
 * stacking, estimating and rooms (dimensions.ts). Built on the shared solid model of `src/geometry/solids`.
 */
export const FAMILIES: Geo4Family[] = [...SHAPE_FAMILIES, ...DIMENSION_FAMILIES];
export const DIAGONAL_UNIT_FAMILIES: Geo4Family[] = DIAGONAL_FAMILIES;

export const geo4CuboidsActivity = defineGeo4Activity({ id: 'geo4Cuboids', i18nPrefix: 'geometry4.cuboids', rulesVersion: 1, families: FAMILIES });
export const geo4CuboidDiagonalsActivity = defineGeo4Activity({ id: 'geo4CuboidDiagonals', i18nPrefix: 'geometry4.cuboidDiagonals', rulesVersion: 1, families: DIAGONAL_UNIT_FAMILIES });

export const generateCuboidQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) => buildGeo4Session(FAMILIES, { difficulty, count, seed });
export const generateCuboidDiagonalQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(DIAGONAL_UNIT_FAMILIES, { difficulty, count, seed });

import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { SURFACE_FAMILIES } from './surfaceFamilies';
import { NET_FAMILIES } from './netFamilies';

/**
 * G4G-07. Two units on the shared solid and net engine of `src/geometry/solids`: the surface area of a box and the cube
 * (F01-F10) and the nets of cubes and boxes (N01-N09).
 */
export const SURFACE_UNIT_FAMILIES: Geo4Family[] = SURFACE_FAMILIES;
export const NET_UNIT_FAMILIES: Geo4Family[] = NET_FAMILIES;

export const geo4SurfaceAreaActivity = defineGeo4Activity({ id: 'geo4SurfaceArea', i18nPrefix: 'geometry4.surfaceArea', rulesVersion: 1, families: SURFACE_UNIT_FAMILIES });
export const geo4NetsActivity = defineGeo4Activity({ id: 'geo4Nets', i18nPrefix: 'geometry4.nets', rulesVersion: 1, families: NET_UNIT_FAMILIES });

export const generateSurfaceQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(SURFACE_UNIT_FAMILIES, { difficulty, count, seed });
export const generateNetQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(NET_UNIT_FAMILIES, { difficulty, count, seed });

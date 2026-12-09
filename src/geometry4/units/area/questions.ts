import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { BASIC_FAMILIES } from './basic';
import { COMPOSITE_FAMILIES } from './composite';
import { MEASURE_FAMILIES } from './measure';
import { ROOM_FAMILIES } from './rooms';

/**
 * Every family of the Area unit (G4G-03): cover and count (basic), measure, tile and compose shapes
 * (intermediate), reason and plan (advanced). The architect challenge appears at every level, from two
 * rooms on a small grid to the 18 x 10 plan.
 */
export const FAMILIES: Geo4Family[] = [...BASIC_FAMILIES, ...MEASURE_FAMILIES, ...COMPOSITE_FAMILIES, ...ROOM_FAMILIES];

export const geo4AreaActivity = defineGeo4Activity({ id: 'geo4Area', i18nPrefix: 'geometry4.area', rulesVersion: 1, families: FAMILIES });

export const generateAreaQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(FAMILIES, { difficulty, count, seed });

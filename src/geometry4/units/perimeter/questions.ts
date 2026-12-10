import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { BASIC_FAMILIES } from './basic';
import { FORMULA_FAMILIES } from './formulas';
import { RECTANGLE_FAMILIES } from './rectangles';
import { SHAPE_FAMILIES } from './shapes';
import { STORY_FAMILIES } from './stories';

/**
 * Every family of the Perimeter unit (G4G-04): trace and count (basic), calculate from lengths and compare
 * with area (intermediate), construct, reason about joins, cut-outs and combinations (advanced).
 * Built on the shared grid engine of G4G-03 (`src/geometry/grid`) and the Area unit's question builders.
 */
export const FAMILIES: Geo4Family[] = [...BASIC_FAMILIES, ...FORMULA_FAMILIES, ...RECTANGLE_FAMILIES, ...SHAPE_FAMILIES, ...STORY_FAMILIES];

export const geo4PerimeterActivity = defineGeo4Activity({ id: 'geo4Perimeter', i18nPrefix: 'geometry4.perimeter', rulesVersion: 1, families: FAMILIES });

export const generatePerimeterQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(FAMILIES, { difficulty, count, seed });

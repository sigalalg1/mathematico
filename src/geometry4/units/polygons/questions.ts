import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { ADVANCED_FAMILIES } from './advanced';
import { RECOGNITION_FAMILIES } from './recognition';

/** Every family of the Polygons unit: recognise, count, name and select (basic/intermediate) and construct or reason (advanced). */
export const FAMILIES: Geo4Family[] = [...RECOGNITION_FAMILIES, ...ADVANCED_FAMILIES];

export const geo4PolygonsActivity = defineGeo4Activity({ id: 'geo4Polygons', i18nPrefix: 'geometry4.polygons', rulesVersion: 1, families: FAMILIES });

export const generatePolygonsQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(FAMILIES, { difficulty, count, seed });

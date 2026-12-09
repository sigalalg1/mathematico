import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { COMPOSE_FAMILIES } from './compose';
import { CONSTRUCT_FAMILIES } from './construct';
import { RECOGNITION_FAMILIES } from './recognition';

/** Every family of the Quadrilaterals unit: recognise and classify (basic, intermediate), compose from triangles, construct and reason (advanced). */
export const FAMILIES: Geo4Family[] = [...RECOGNITION_FAMILIES, ...COMPOSE_FAMILIES, ...CONSTRUCT_FAMILIES];

export const geo4QuadrilateralsActivity = defineGeo4Activity({ id: 'geo4Quadrilaterals', i18nPrefix: 'geometry4.quadrilaterals', rulesVersion: 1, families: FAMILIES });

export const generateQuadrilateralsQuestions = ({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) =>
  buildGeo4Session(FAMILIES, { difficulty, count, seed });

import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { FAMILIES_1 } from './families1';
import { FAMILIES_2 } from './families2';

/** Every practice family of the Fundamental Concepts unit. */
export const FAMILIES: Geo4Family[] = [...FAMILIES_1, ...FAMILIES_2];

export const geo4ConceptsActivity = defineGeo4Activity({ id: 'geo4Concepts', i18nPrefix: 'geometry4.concepts', rulesVersion: 1, families: FAMILIES });

export function generateConceptsQuestions({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) {
  return buildGeo4Session(FAMILIES, { difficulty, count, seed });
}

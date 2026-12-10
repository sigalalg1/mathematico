import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { REFLECTION_FAMILIES } from './reflection';
import { ROTATION_FAMILIES } from './rotation';
import { FAMILIAR_FAMILIES } from './familiar';

/**
 * The three symmetry units of G4G-05, each independently accessible (lesson + practice):
 * reflection, rotation and familiar shapes. All of them are built on the shared transformation engine
 * (`src/geometry/transform`, which also serves Grade 7).
 */
export const REFLECTION: Geo4Family[] = REFLECTION_FAMILIES;
export const ROTATION: Geo4Family[] = ROTATION_FAMILIES;
export const FAMILIAR: Geo4Family[] = FAMILIAR_FAMILIES;

export const geo4ReflectionActivity = defineGeo4Activity({ id: 'geo4Reflection', i18nPrefix: 'geometry4.reflection', rulesVersion: 1, families: REFLECTION });
export const geo4RotationActivity = defineGeo4Activity({ id: 'geo4Rotation', i18nPrefix: 'geometry4.rotation', rulesVersion: 1, families: ROTATION });
export const geo4FamiliarShapesActivity = defineGeo4Activity({ id: 'geo4FamiliarShapes', i18nPrefix: 'geometry4.familiarShapes', rulesVersion: 1, families: FAMILIAR });

export const generateReflectionQuestions = (args: { difficulty: Geo4Difficulty; count: number; seed?: number }) => buildGeo4Session(REFLECTION, args);
export const generateRotationQuestions = (args: { difficulty: Geo4Difficulty; count: number; seed?: number }) => buildGeo4Session(ROTATION, args);
export const generateFamiliarShapesQuestions = (args: { difficulty: Geo4Difficulty; count: number; seed?: number }) => buildGeo4Session(FAMILIAR, args);

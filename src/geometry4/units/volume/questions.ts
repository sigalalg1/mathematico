import { buildGeo4Session, defineGeo4Activity, type Geo4Difficulty, type Geo4Family } from '../../question';
import { VOLUME_FAMILIES } from './volumeFamilies';
import { CAPACITY_FAMILIES } from './capacityFamilies';
import { DENSITY_FAMILIES } from './densityFamilies';

/**
 * G4G-08. Three units on the shared solid engine of `src/geometry/solids`: volume of unit-cube solids and boxes (V01-V23),
 * units of volume and capacity (U01-U16) and density (D01-D08).
 */
export const VOLUME_UNIT_FAMILIES: Geo4Family[] = VOLUME_FAMILIES;
export const CAPACITY_UNIT_FAMILIES: Geo4Family[] = CAPACITY_FAMILIES;
export const DENSITY_UNIT_FAMILIES: Geo4Family[] = DENSITY_FAMILIES;

export const geo4VolumeActivity = defineGeo4Activity({ id: 'geo4Volume', i18nPrefix: 'geometry4.volume', rulesVersion: 1, families: VOLUME_UNIT_FAMILIES });
export const geo4CapacityActivity = defineGeo4Activity({ id: 'geo4Capacity', i18nPrefix: 'geometry4.capacity', rulesVersion: 1, families: CAPACITY_UNIT_FAMILIES });
export const geo4DensityActivity = defineGeo4Activity({ id: 'geo4Density', i18nPrefix: 'geometry4.density', rulesVersion: 1, families: DENSITY_UNIT_FAMILIES });

type Args = { difficulty: Geo4Difficulty; count: number; seed?: number };
export const generateVolumeQuestions = ({ difficulty, count, seed }: Args) => buildGeo4Session(VOLUME_UNIT_FAMILIES, { difficulty, count, seed });
export const generateCapacityQuestions = ({ difficulty, count, seed }: Args) => buildGeo4Session(CAPACITY_UNIT_FAMILIES, { difficulty, count, seed });
export const generateDensityQuestions = ({ difficulty, count, seed }: Args) => buildGeo4Session(DENSITY_UNIT_FAMILIES, { difficulty, count, seed });

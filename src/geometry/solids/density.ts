/**
 * Density (G4G-08, D01-D08): the exercise densities of a few materials, in whole grams per cubic centimetre. They are
 * rounded, textbook numbers for exercises, not the exact physical constants; samples are solid and the same all through
 * (no buoyancy, no air, no force). Masses are whole numbers of grams; kilograms are converted exactly through `units.ts`.
 */
import { rat } from '../../signedNumbers/rational';

export type MaterialId = 'water' | 'iron' | 'copper' | 'silver' | 'gold';

export interface Material {
  id: MaterialId;
  /** Grams in each cubic centimetre (rounded for the exercises). */
  density: number;
}

export const MATERIALS: Material[] = [
  { id: 'water', density: 1 },
  { id: 'iron', density: 8 },
  { id: 'copper', density: 9 },
  { id: 'silver', density: 10 },
  { id: 'gold', density: 19 },
];

export const materialById = (id: MaterialId): Material => MATERIALS.find((m) => m.id === id)!;

/** Mass in grams of `volume` cm cubed of the material. */
export const massOf = (material: Material, volume: number): number => material.density * volume;

/** The volume in cm cubed that has this mass, when it is a whole number; otherwise null. */
export function volumeOfMass(material: Material, mass: number): number | null {
  const v = rat(mass, material.density);
  return v.d === 1 ? v.n : null;
}

/** The one material whose density equals mass / volume exactly; null when none does. */
export function identifyMaterial(mass: number, volume: number): Material | null {
  if (volume <= 0) return null;
  const ratio = rat(mass, volume);
  return MATERIALS.find((m) => ratio.d === 1 && ratio.n === m.density) ?? null;
}

/** The materials from the heaviest to the lightest for the same volume. */
export const byMassDescending = (ids: readonly MaterialId[]): MaterialId[] =>
  [...ids].sort((a, b) => materialById(b).density - materialById(a).density);

/** Water is about 1 g in each cm cubed, so 1 L (1000 cm cubed) is about 1000 g = 1 kg. */
export const WATER_GRAMS_PER_LITRE = 1000;

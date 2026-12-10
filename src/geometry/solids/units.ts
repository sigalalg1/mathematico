/**
 * Units of measure (G4G-08, U01-U16): lengths, areas, volumes and masses with exact conversion.
 * Every quantity is an exact rational number in one canonical unit per kind (cm, cm squared, cm cubed = millilitre, gram),
 * so 1.5 L is exactly 1500 mL and 1 m cubed is exactly 1,000,000 cm cubed, with no floating point. A conversion between
 * different kinds (a length to a volume, a litre to a gram) is refused, not computed. Pure; no labels here, the
 * localized names live in the i18n fragments.
 */
import { eq, mul, rat, type Rational } from '../../signedNumbers/rational';

export type Dimension = 'length' | 'area' | 'volume' | 'mass';
export type UnitId = 'cm' | 'dm' | 'm' | 'cm2' | 'dm2' | 'm2' | 'cm3' | 'dm3' | 'm3' | 'mL' | 'L' | 'g' | 'kg';

export const UNITS: Record<UnitId, { dimension: Dimension; /** How many canonical units make one of this unit. */ size: number }> = {
  cm: { dimension: 'length', size: 1 },
  dm: { dimension: 'length', size: 10 },
  m: { dimension: 'length', size: 100 },
  cm2: { dimension: 'area', size: 1 },
  dm2: { dimension: 'area', size: 100 },
  m2: { dimension: 'area', size: 10_000 },
  cm3: { dimension: 'volume', size: 1 },
  mL: { dimension: 'volume', size: 1 },
  dm3: { dimension: 'volume', size: 1000 },
  L: { dimension: 'volume', size: 1000 },
  m3: { dimension: 'volume', size: 1_000_000 },
  g: { dimension: 'mass', size: 1 },
  kg: { dimension: 'mass', size: 1000 },
};

export const UNIT_IDS = Object.keys(UNITS) as UnitId[];
export const dimensionOf = (unit: UnitId): Dimension => UNITS[unit].dimension;
export const sameKind = (a: UnitId, b: UnitId): boolean => dimensionOf(a) === dimensionOf(b);
export const unitsOf = (dimension: Dimension): UnitId[] => UNIT_IDS.filter((u) => dimensionOf(u) === dimension);

export class UnitError extends Error {
  constructor(from: UnitId, to: UnitId) {
    super(`cannot convert ${dimensionOf(from)} (${from}) to ${dimensionOf(to)} (${to})`);
  }
}

/** The same quantity in another unit of the same kind; a different kind throws a `UnitError`. */
export function convert(value: Rational, from: UnitId, to: UnitId): Rational {
  if (!sameKind(from, to)) throw new UnitError(from, to);
  return mul(value, rat(UNITS[from].size, UNITS[to].size));
}

/** The whole-number conversion of a whole number, or null when the answer is not a whole number or the kinds differ. */
export function convertWhole(value: number, from: UnitId, to: UnitId): number | null {
  if (!sameKind(from, to)) return null;
  const out = rat(value * UNITS[from].size, UNITS[to].size);
  return out.d === 1 ? out.n : null;
}

/** Are two quantities (in any units of one kind) the same amount? Different kinds are never equal. */
export function sameAmount(a: { value: Rational; unit: UnitId }, b: { value: Rational; unit: UnitId }): boolean {
  return sameKind(a.unit, b.unit) && eq(convert(a.value, a.unit, b.unit), b.value);
}

/** The volume in cm cubed of a box whose edges are given in `unit`. */
export const boxVolumeIn = (dims: readonly [number, number, number], unit: UnitId): number => {
  if (dimensionOf(unit) !== 'length') throw new UnitError(unit, 'cm');
  return dims[0] * dims[1] * dims[2] * UNITS[unit].size ** 3;
};

/** 10 cm = 1 dm: the cubes of a decimetre cube, ten rows by ten columns by ten layers. */
export const CM_CUBES_IN_DM_CUBE = 10 * 10 * 10;

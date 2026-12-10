import { describe, expect, it } from 'vitest';
import {
  MATERIALS,
  UNIT_IDS,
  UnitError,
  UNITS,
  boxVolume,
  boxVolumeIn,
  boxesOfVolume,
  byMassDescending,
  convert,
  convertWhole,
  cubeEdge,
  dimensionOf,
  fitsInside,
  identifyMaterial,
  insideDims,
  massOf,
  materialById,
  matchesBox,
  missingDimension,
  packVerdict,
  sameAmount,
  sameBox,
  scaleBox,
  squareSide,
  surfaceArea,
  tilingCount,
  tilingEdges,
  triplesOfVolume,
  volumeFactor,
  volumeOfMass,
  type Vec,
} from '../index';
import { formatRational, rat } from '../../../signedNumbers/rational';

describe('volume of boxes (G4G-08)', () => {
  it('fixtures: 4 x 3 x 5 = 60 cm3; the box 2 x 3 x 4 has surface area 52 and volume 24', () => {
    expect(boxVolume([4, 3, 5])).toBe(60);
    expect(surfaceArea([2, 3, 4])).toBe(52);
    expect(boxVolume([2, 3, 4])).toBe(24);
  });

  it('boxes of equal volume: every one, each once, turned copies are the same box', () => {
    const list = boxesOfVolume(24);
    expect(list).toEqual([[1, 1, 24], [1, 2, 12], [1, 3, 8], [1, 4, 6], [2, 2, 6], [2, 3, 4]]);
    for (const box of list) expect(boxVolume(box)).toBe(24);
    expect(sameBox([4, 2, 3], [2, 3, 4])).toBe(true);
    expect(sameBox([4, 2, 3], [2, 3, 5])).toBe(false);
    // every ordered triple up to 24 is a turned copy of one of them
    for (const t of triplesOfVolume(24, 24)) expect(list.some((b) => sameBox(b, t))).toBe(true);
    expect(triplesOfVolume(24, 24)).toHaveLength(list.reduce((n, b) => n + new Set([b.join(), [b[0], b[2], b[1]].join(), [b[1], b[0], b[2]].join(), [b[1], b[2], b[0]].join(), [b[2], b[0], b[1]].join(), [b[2], b[1], b[0]].join()]).size, 0));
  });

  it('an edge and the volume: any box that matches is accepted, in any order', () => {
    expect(matchesBox([5, 3, 4], 60, 4)).toBe(true);
    expect(matchesBox([4, 15, 1], 60, 4)).toBe(true);
    expect(matchesBox([4, 5, 5], 60, 4)).toBe(false);
    expect(matchesBox([3, 4, 5], 60, 7)).toBe(false);
    expect(matchesBox([0, 60, 1], 0)).toBe(false);
    expect(matchesBox([2.5, 4, 6], 60)).toBe(false);
  });

  it('inverse problems use whole numbers, no roots', () => {
    expect(missingDimension(60, 4, 5)).toBe(3);
    expect(missingDimension(61, 4, 5)).toBeNull();
    expect(squareSide(36)).toBe(6);
    expect(squareSide(35)).toBeNull();
    expect(cubeEdge(64)).toBe(4);
    expect(cubeEdge(1000)).toBe(10);
    expect(cubeEdge(65)).toBeNull();
    expect(cubeEdge(1)).toBe(1);
  });

  it('doubling one, two or all three dimensions multiplies the volume by 2, 4 or 8', () => {
    const box: Vec = [2, 3, 5];
    expect(boxVolume(scaleBox(box, [2, 1, 1])) / boxVolume(box)).toBe(2);
    expect(boxVolume(scaleBox(box, [2, 2, 1])) / boxVolume(box)).toBe(4);
    expect(boxVolume(scaleBox(box, [2, 2, 2])) / boxVolume(box)).toBe(8);
    expect(volumeFactor([2, 1, 2])).toBe(4);
    expect(volumeFactor([2, 2, 2])).toBe(8);
  });

  it('exact tiling by identical cubes: only when the edge divides every dimension', () => {
    expect(tilingCount([6, 4, 4], 2)).toBe(12);
    expect(tilingCount([6, 4, 4], 4)).toBeNull();
    expect(tilingCount([6, 4, 5], 2)).toBeNull();
    expect(tilingEdges([6, 4, 4])).toEqual([1, 2]);
    expect(tilingEdges([6, 6, 6])).toEqual([1, 2, 3, 6]);
    // the volume of the cubes adds up to the volume of the box
    for (const e of tilingEdges([12, 6, 6])) expect(tilingCount([12, 6, 6], e)! * e ** 3).toBe(12 * 6 * 6);
  });

  it('enough volume is not a fit: a long thin block can be small and still not go in', () => {
    expect(packVerdict([1, 1, 5], [2, 3, 4])).toBe('noFit');
    expect(boxVolume([1, 1, 5])).toBeLessThan(boxVolume([2, 3, 4]));
    expect(packVerdict([2, 3, 5], [2, 3, 4])).toBe('tooMuch');
    expect(packVerdict([4, 3, 2], [2, 3, 4])).toBe('fits');
    expect(packVerdict([1, 2, 3], [2, 3, 4])).toBe('fits');
    expect(fitsInside([4, 1, 1], [1, 4, 1])).toBe(true);
    expect(fitsInside([5, 1, 1], [4, 4, 4])).toBe(false);
  });

  it('inside dimensions of a hollow box with walls', () => {
    expect(insideDims([10, 6, 5], 1)).toEqual([8, 4, 3]);
  });
});

describe('exact units (G4G-08)', () => {
  it('1 m3 = 1,000,000 cm3 = 1000 dm3 = 1000 L; 1.5 L = 1500 mL; 1 dm3 = 1 L; 1 cm3 = 1 mL', () => {
    expect(convertWhole(1, 'm3', 'cm3')).toBe(1_000_000);
    expect(convertWhole(1, 'm3', 'dm3')).toBe(1000);
    expect(convertWhole(1, 'm3', 'L')).toBe(1000);
    expect(convertWhole(1, 'dm3', 'cm3')).toBe(1000);
    expect(convertWhole(1, 'dm3', 'L')).toBe(1);
    expect(convertWhole(1, 'cm3', 'mL')).toBe(1);
    expect(convertWhole(1000, 'mL', 'L')).toBe(1);
    expect(convert(rat(3, 2), 'L', 'mL')).toEqual(rat(1500));
    expect(convert(rat(1500), 'mL', 'L')).toEqual(rat(3, 2));
    expect(formatRational(convert(rat(1500), 'mL', 'L'), 'decimal')).toBe('1.5');
    expect(formatRational(convert(rat(4750), 'g', 'kg'), 'decimal')).toBe('4.75');
    expect(convertWhole(10, 'cm', 'dm')).toBe(1);
    expect(convertWhole(1, 'dm', 'cm')).toBe(10);
    expect(convertWhole(1, 'm', 'cm')).toBe(100);
    expect(convertWhole(1, 'm2', 'cm2')).toBe(10_000);
    expect(convertWhole(1, 'kg', 'g')).toBe(1000);
  });

  it('a conversion between different kinds of quantity is refused, never computed', () => {
    expect(() => convert(rat(1), 'm', 'm2')).toThrow(UnitError);
    expect(() => convert(rat(1), 'm2', 'm3')).toThrow(UnitError);
    expect(() => convert(rat(1), 'L', 'kg')).toThrow(UnitError);
    expect(() => convert(rat(1), 'cm3', 'cm2')).toThrow(UnitError);
    expect(convertWhole(1, 'L', 'g')).toBeNull();
    expect(convertWhole(500, 'mL', 'L')).toBeNull(); // 0.5 L is not a whole number of litres
    for (const a of UNIT_IDS) for (const b of UNIT_IDS) {
      if (dimensionOf(a) === dimensionOf(b)) expect(() => convert(rat(1), a, b)).not.toThrow();
      else expect(() => convert(rat(1), a, b)).toThrow(UnitError);
    }
  });

  it('exact round trips for every unit pair (no floating point)', () => {
    for (const a of UNIT_IDS) for (const b of UNIT_IDS) {
      if (dimensionOf(a) !== dimensionOf(b)) continue;
      for (const v of [rat(1), rat(3, 2), rat(7, 3), rat(250)]) expect(convert(convert(v, a, b), b, a)).toEqual(v);
    }
    for (const u of UNIT_IDS) expect(Number.isInteger(UNITS[u].size)).toBe(true);
  });

  it('sameAmount compares quantities exactly, in any unit of one kind', () => {
    expect(sameAmount({ value: rat(2500), unit: 'g' }, { value: rat(5, 2), unit: 'kg' })).toBe(true);
    expect(sameAmount({ value: rat(2500), unit: 'g' }, { value: rat(25), unit: 'kg' })).toBe(false);
    expect(sameAmount({ value: rat(1), unit: 'L' }, { value: rat(1), unit: 'kg' })).toBe(false);
    expect(sameAmount({ value: rat(1), unit: 'dm3' }, { value: rat(1), unit: 'L' })).toBe(true);
  });

  it('the volume of a box measured in dm or m in cm cubed', () => {
    expect(boxVolumeIn([1, 1, 1], 'dm')).toBe(1000);
    expect(boxVolumeIn([1, 1, 1], 'm')).toBe(1_000_000);
    expect(boxVolumeIn([5, 4, 3], 'dm')).toBe(60_000);
    expect(() => boxVolumeIn([1, 1, 1], 'L')).toThrow(UnitError);
  });
});

describe('density with the rounded exercise materials (G4G-08)', () => {
  it('the table: water 1, iron 8, copper 9, silver 10, gold 19 g per cm3', () => {
    expect(MATERIALS.map((m) => [m.id, m.density])).toEqual([['water', 1], ['iron', 8], ['copper', 9], ['silver', 10], ['gold', 19]]);
  });

  it('fixture: 250 cm3 of exercise gold has a mass of 4750 g = 4.75 kg', () => {
    expect(massOf(materialById('gold'), 250)).toBe(4750);
    expect(convertWhole(4750, 'g', 'kg')).toBeNull();
    expect(formatRational(convert(rat(4750), 'g', 'kg'), 'decimal')).toBe('4.75');
  });

  it('1 L of water is about 1000 g = 1 kg', () => {
    expect(massOf(materialById('water'), convertWhole(1, 'L', 'cm3')!)).toBe(1000);
    expect(convertWhole(1000, 'g', 'kg')).toBe(1);
  });

  it('identify the material from mass and volume: exact, and none when no material matches', () => {
    expect(identifyMaterial(4750, 250)?.id).toBe('gold');
    expect(identifyMaterial(80, 10)?.id).toBe('iron');
    expect(identifyMaterial(90, 10)?.id).toBe('copper');
    expect(identifyMaterial(100, 10)?.id).toBe('silver');
    expect(identifyMaterial(10, 10)?.id).toBe('water');
    expect(identifyMaterial(85, 10)).toBeNull();
    expect(identifyMaterial(5, 0)).toBeNull();
    // every material, every volume: recovered exactly
    for (const m of MATERIALS) for (const v of [1, 2, 5, 13, 250]) expect(identifyMaterial(massOf(m, v), v)?.id).toBe(m.id);
  });

  it('volume from mass, and the heaviest of equal samples', () => {
    expect(volumeOfMass(materialById('iron'), 80)).toBe(10);
    expect(volumeOfMass(materialById('iron'), 81)).toBeNull();
    expect(byMassDescending(['silver', 'water', 'gold', 'iron'])).toEqual(['gold', 'silver', 'iron', 'water']);
  });
});

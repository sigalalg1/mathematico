import { describe, expect, it } from 'vitest';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { CAPACITY_UNIT_FAMILIES, DENSITY_UNIT_FAMILIES, VOLUME_UNIT_FAMILIES } from '../units/volume/questions';
import { capacityOfOpenNet, openNetOf } from '../units/volume/volumeFamilies';
import { countVoxels, hiddenCount, planTotal, type Vec } from '../../geometry/solids';
import { createSeededRandom } from '../../utils/seededRandom';

const family = (families: Geo4Family[], name: string): Geo4Family => families.find((f) => f.family === name)!;
const make = (f: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  f.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${f.family}-${level}-${seed}` });
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const each = (families: Geo4Family[], name: string, check: (q: Geo4Question, level: string, seed: number) => void) => {
  const f = family(families, name);
  expect(f, name).toBeDefined();
  for (const level of f.difficulties) for (const seed of SEEDS) check(make(f, seed, level), level, seed);
};
const numbers = (text: unknown): number[] => String(text).match(/\d+/g)?.map(Number) ?? [];
const unitOf = (value: unknown): string => String(value).replace('i18n:solids.unit.', '');

// independent tables: sizes in the canonical unit (cm3 for volume, g for mass), written here and not read from the engine
const SIZE: Record<string, number> = { cm3: 1, mL: 1, dm3: 1000, L: 1000, m3: 1_000_000 };
const DENSITY: Record<string, number> = { water: 1, iron: 8, copper: 9, silver: 10, gold: 19 };

describe('G4G-08 volume: answers agree with an independent computation', () => {
  it('counting cubes: the answer is the number of cubes in the plan, and from the second level some are hidden', () => {
    each(VOLUME_UNIT_FAMILIES, 'countCubes', (q, level) => {
      const v = q.voxels!;
      expect(Number(q.solution)).toBe(countVoxels(v.cells));
      expect(Number(q.solution)).toBe(planTotal(v.plan!));
      if (level !== 'basic') expect(hiddenCount(v.cells, v.view), 'a cube is hidden').toBeGreaterThan(0);
    });
  });

  it('layers: the answer is the layer size, the height or the product of the printed edges', () => {
    each(VOLUME_UNIT_FAMILIES, 'layersBox', (q) => {
      const v = q.voxels!;
      const total = countVoxels(v.cells);
      expect([total, v.plan!.length * v.plan![0].length, v.plan![0][0]]).toContain(Number(q.solution));
    });
  });

  it('equal volume: every box with the volume but not the same box is accepted, turning the box is refused', () => {
    each(VOLUME_UNIT_FAMILIES, 'sameVolume', (q) => {
      const given = numbers(q.promptParams!.dims) as Vec;
      const volume = Number(q.promptParams!.v);
      expect(given[0] * given[1] * given[2]).toBe(volume);
      const [a, b, c] = given;
      for (const turned of [`${b},${a},${c}`, `${c},${b},${a}`, `${a},${c},${b}`]) expect(q.evaluate(turned).correct, `${turned} is the same box`).toBe(false);
      expect(q.evaluate(q.solution).correct).toBe(true);
      const [x, y, z] = q.solution.split(',');
      for (const order of [`${y},${z},${x}`, `${z},${y},${x}`]) expect(q.evaluate(order).correct, `${order} is the same answer in another order`).toBe(true);
      expect(q.evaluate(`${a},${b},${c + 1}`).correct).toBe(false);
    });
  });

  it('doubling: the factor is 2, 4 or 8 and the volume of the new box is that many times as big', () => {
    each(VOLUME_UNIT_FAMILIES, 'doubleFactor', (q) => {
      expect([2, 4, 8]).toContain(Number(q.solution));
      expect(q.evaluate(q.solution).correct).toBe(true);
    });
    each(VOLUME_UNIT_FAMILIES, 'doubleVolume', (q) => {
      const [a, b, c] = numbers(q.promptParams!.dims);
      const answer = Number(q.solution);
      const ratio = answer / (a * b * c);
      expect([2, 4, 8]).toContain(ratio);
    });
    each(VOLUME_UNIT_FAMILIES, 'scaledModel', (q) => {
      const small = Number(q.promptParams!.small);
      expect(Number(q.solution)).toBe(small * 8);
    });
  });

  it('the capacity of an open net comes from the net itself and the same net always gives the same volume', () => {
    const seen = new Set<number>();
    for (const dims of [[2, 3, 4], [3, 3, 2], [1, 4, 5], [2, 2, 5]] as Vec[]) {
      for (const seed of [1, 2, 3, 4, 5]) {
        const rects = openNetOf(createSeededRandom(seed), dims);
        const volume = capacityOfOpenNet(rects);
        expect(volume, `${dims} ${seed}`).toBe(dims[0] * dims[1] * dims[2]);
        seen.add(volume!);
      }
    }
    expect([...seen].sort((x, y) => x - y)).toEqual([18, 20, 24]); // 3 x 3 x 2 = 18, 2 x 3 x 4 = 24, and 1 x 4 x 5 and 2 x 2 x 5 are both 20
  });
});

describe('G4G-08 capacity: answers agree with an independent computation', () => {
  it('conversions use the table 1 dm3 = 1000 cm3 = 1 L, 1 cm3 = 1 mL, 1 m3 = 1000 dm3 and are exact', () => {
    each(CAPACITY_UNIT_FAMILIES, 'convertVolume', (q) => {
      const from = unitOf(q.promptParams!.from);
      const to = unitOf(q.promptParams!.to);
      const n = Number(q.promptParams!.n);
      expect((n * SIZE[from]) / SIZE[to]).toBe(Number(q.solution));
      expect(Number.isInteger(Number(q.solution))).toBe(true);
    });
  });

  it('a carton in cm holds as many mL as cm3, and in litres when divided by 1000; the same box in dm is litres', () => {
    each(CAPACITY_UNIT_FAMILIES, 'cartonCapacity', (q, level) => {
      const edges = numbers(q.promptParams!.dims);
      const cm3 = edges[0] * edges[1] * edges[2] * (unitOf(q.promptParams!.g) === 'dm' ? 1000 : 1);
      const asked = String(q.promptKey).endsWith('.ml') ? cm3 : cm3 / 1000;
      expect(Number(q.solution), `${level} ${edges}`).toBe(asked);
    });
  });

  it('1 m3 is 1,000,000 cm3 and 1000 L: pools in m3 give litres and bottles that divide it exactly', () => {
    each(CAPACITY_UNIT_FAMILIES, 'poolTank', (q) => {
      const key = String(q.promptKey);
      const edges = numbers(q.promptParams!.dims);
      const volume = edges[0] * edges[1] * edges[2];
      if (key.endsWith('tank.dm')) expect(Number(q.solution)).toBe(volume);
      else if (key.endsWith('tank.m')) expect(Number(q.solution)).toBe(volume * 1000);
      else expect(Number(q.solution) * Number(q.promptParams!.size)).toBe(volume * 1000);
    });
  });

  it('the unit facts: the right option is the independent factor between the two units', () => {
    each(CAPACITY_UNIT_FAMILIES, 'unitFact', (q) => {
      const from = unitOf(q.promptParams!.from);
      const to = unitOf(q.promptParams!.to);
      expect(Number(q.solution)).toBe(SIZE[from] / SIZE[to]);
    });
  });

  it('the decimetre cube: a layer is 100 cubes, a row 10, the cube 1000', () => {
    each(CAPACITY_UNIT_FAMILIES, 'dmCube', (q) => {
      const key = String(q.promptKey);
      expect(Number(q.solution)).toBe(key.endsWith('.layer') ? 100 : key.endsWith('.total') ? 1000 : 10);
    });
  });

  it('every aquarium that holds the target is picked and no other', () => {
    each(CAPACITY_UNIT_FAMILIES, 'aquariumPick', (q) => {
      const target = Number(q.promptParams!.n);
      const response = q.response;
      if (response.type !== 'multi') throw new Error('multi');
      const chosen = response.options
        .filter((o) => {
          const edges = o.label!.match(/\d+/g)!.map(Number);
          const dm = unitOf(o.unit!.replace('solids.unit.', '')) === 'cm' ? edges.map((e) => e / 10) : edges;
          return dm[0] * dm[1] * dm[2] === target;
        })
        .map((o) => o.id);
      expect(chosen.sort().join(',')).toBe(q.solution.split(',').sort().join(','));
    });
  });
});

describe('G4G-08 density: answers agree with the exercise table', () => {
  it('mass = volume x the density of the material: 250 cm3 of gold is 4750 g', () => {
    expect(250 * DENSITY.gold).toBe(4750);
    each(DENSITY_UNIT_FAMILIES, 'massFromVolume', (q) => {
      const material = String(q.promptParams!.material).split('.').pop()!;
      expect(Number(q.solution)).toBe(Number(q.promptParams!.v) * DENSITY[material]);
    });
  });

  it('volume from mass divides exactly', () => {
    each(DENSITY_UNIT_FAMILIES, 'volumeFromMass', (q) => {
      const material = String(q.promptParams!.material).split('.').pop()!;
      expect(Number(q.solution) * DENSITY[material]).toBe(Number(q.promptParams!.m));
    });
  });

  it('a block in kg: grams divided by 1000, always a whole number of kilograms', () => {
    each(DENSITY_UNIT_FAMILIES, 'blockKg', (q) => {
      const material = String(q.promptParams!.material).split('.').pop()!;
      expect(Number(q.solution) * 1000).toBe(Number(q.promptParams!.v) * DENSITY[material]);
    });
  });

  it('the material of a sample is the one whose density is its mass divided by its volume, and only one', () => {
    each(DENSITY_UNIT_FAMILIES, 'identifyMaterial', (q) => {
      const grams = Number(q.promptParams!.g);
      const volume = Number(q.promptParams!.v);
      const matches = Object.entries(DENSITY).filter(([, d]) => d * volume === grams).map(([id]) => id);
      expect(matches).toEqual([q.solution]);
    });
  });

  it('water: 1 L is 1000 g is 1 kg', () => {
    each(DENSITY_UNIT_FAMILIES, 'waterFacts', (q) => {
      const key = String(q.promptKey).split('.').pop();
      const n = Number(q.promptParams!.n);
      const expected = { litreGrams: 1000, mlGrams: n, litresKg: n, gramsMl: n, kgLitres: n }[key as string];
      expect(Number(q.solution)).toBe(expected);
    });
  });
});

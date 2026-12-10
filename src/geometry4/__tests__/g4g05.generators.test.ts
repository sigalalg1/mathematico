import { describe, expect, it } from 'vitest';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIAR, REFLECTION, ROTATION } from '../units/symmetry/questions';
import { checkQuestion } from './g4g05.check';
import { createSeededRandom } from '../../utils/seededRandom';

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });

const SEEDS = 25;

const UNITS: [string, Geo4Family[]][] = [
  ['reflection', REFLECTION],
  ['rotation', ROTATION],
  ['familiarShapes', FAMILIAR],
];

describe.each(UNITS)('%s families: generator invariants', (_unit, families) => {
  it('all three levels are served and every family names its skill and response', () => {
    for (const level of GEO4_DIFFICULTIES) expect(families.filter((f) => f.difficulties.includes(level)).length, level).toBeGreaterThanOrEqual(3);
    for (const f of families) {
      expect(f.skill.length).toBeGreaterThan(20);
      expect(f.difficulties.length).toBeGreaterThan(0);
    }
    expect(new Set(families.map((f) => f.family)).size).toBe(families.length);
  });

  it('every question of every family and level is sound and accepts its own solution', () => {
    for (const family of families) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= SEEDS; seed += 1) checkQuestion(make(family, seed, level));
      }
    }
  });

  it('mixes recognition, construction and counting responses (not all multiple choice)', () => {
    const types = new Set(families.map((f) => f.response));
    expect(types.size).toBeGreaterThanOrEqual(2);
    expect(types.has('choice')).toBe(true);
    expect(families.filter((f) => f.response !== 'choice').length).toBeGreaterThanOrEqual(2);
  });
});

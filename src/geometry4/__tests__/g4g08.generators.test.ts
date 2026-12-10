import { describe, expect, it } from 'vitest';
import { assertQuestionIsSound, GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { CAPACITY_UNIT_FAMILIES, DENSITY_UNIT_FAMILIES, VOLUME_UNIT_FAMILIES } from '../units/volume/questions';
import { createSeededRandom } from '../../utils/seededRandom';

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const text = (x: Geo4Question) => JSON.stringify(x, (_, v) => (typeof v === 'function' ? undefined : v));

const UNITS = [
  { name: 'volume', families: VOLUME_UNIT_FAMILIES },
  { name: 'capacity', families: CAPACITY_UNIT_FAMILIES },
  { name: 'density', families: DENSITY_UNIT_FAMILIES },
];

describe.each(UNITS)('G4G-08 $name families: generation is sound and deterministic', ({ families }) => {
  it('every level has enough families, and no family name repeats', () => {
    expect(new Set(families.map((f) => f.family)).size).toBe(families.length);
    for (const level of GEO4_DIFFICULTIES) expect(families.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(6);
  });

  it('each question is sound, accepts its own solution, is the same for the same seed, and shows no unresolved text', () => {
    for (const family of families) {
      for (const level of family.difficulties) {
        for (const seed of SEEDS) {
          const q = make(family, seed, level);
          assertQuestionIsSound(q);
          expect(q.evaluate(q.solution).correct, `${family.family} ${level} ${seed}`).toBe(true);
          expect(text(make(family, seed, level)), `${family.family} ${level} ${seed} is deterministic`).toBe(text(q));
          expect(q.answerText, family.family).not.toMatch(/undefined|NaN/);
          expect(JSON.stringify(q.promptParams ?? {}), `${family.family} params`).not.toMatch(/undefined|NaN/);
        }
      }
    }
  });

  it('a malformed or impossible answer is explained and never throws', () => {
    for (const family of families) {
      for (const level of family.difficulties) {
        const q = make(family, 3, level);
        for (const value of ['', 'x', '0', '999999', '-1', '1,2', '0,0,0', '1,1,1,1', 'o9,o8', '\u0000', '99999999999999999999']) {
          const e = q.evaluate(value);
          expect(typeof e.correct).toBe('boolean');
          expect(e.messageKey, `${family.family} ${value}`).toBeTruthy();
        }
      }
    }
  });
});

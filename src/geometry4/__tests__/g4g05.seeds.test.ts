import { describe, expect, it } from 'vitest';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIAR, REFLECTION, ROTATION } from '../units/symmetry/questions';
import { createSeededRandom } from '../../utils/seededRandom';
import { checkQuestion } from './g4g05.check';

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });

const SEEDS = 250;

/** Thousands of seeded questions per unit: sound, solvable, one right option, graded by the engine, never throwing on junk. */
describe.each([
  ['reflection', REFLECTION],
  ['rotation', ROTATION],
  ['familiarShapes', FAMILIAR],
] as const)('seeded invariants of the %s unit', (_unit, families) => {
  for (const family of families) {
    it(`${family.family}: ${SEEDS} seeds per level`, () => {
      expect(family.difficulties.length).toBeGreaterThan(0);
      for (const level of family.difficulties) for (let seed = 1; seed <= SEEDS; seed += 1) checkQuestion(make(family, seed * 7919, level));
    });
  }

  it('the same seed gives the same question (deterministic)', () => {
    for (const family of families) {
      const level = family.difficulties[0];
      const a = make(family, 4242, level);
      const b = make(family, 4242, level);
      expect(b.solution).toBe(a.solution);
      expect(b.promptKey).toBe(a.promptKey);
      expect(JSON.stringify(b.symFigure ?? null)).toBe(JSON.stringify(a.symFigure ?? null));
    }
  });

  it('across seeds a family is varied: more than one solution or figure', () => {
    for (const family of families) {
      const level = family.difficulties[family.difficulties.length - 1];
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const q = make(family, seed, level);
        seen.add(q.solution + JSON.stringify(q.symFigure ?? '') + JSON.stringify(q.response));
      }
      expect(seen.size, family.family).toBeGreaterThan(3);
    }
  });
});

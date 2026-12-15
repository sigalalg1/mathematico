import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { correctSplit, DIST_BUILDERS, generateSplit, missingEquation, productsOf, splitDistractors, valueOf, wholeExpr, type MissingKind } from '../distributive';
import { forEachQuestion, LEVELS } from './soundness';

describe('distributive property: the split', () => {
  it('splits at the tens for basic and intermediate, in range, and the parts sum to the factor', () => {
    for (const level of LEVELS) {
      const random = seededRandom(3);
      for (let i = 0; i < 300; i += 1) {
        const spec = generateSplit(level, random, false);
        expect(spec.parts[0] + spec.parts[1]).toBe(spec.b);
        expect(spec.parts[0] % 10).toBe(0);
        expect(spec.parts[1]).toBeGreaterThanOrEqual(1);
        expect(spec.parts[1]).toBeLessThanOrEqual(9);
        if (level === 'basic') {
          expect(spec.b).toBeGreaterThanOrEqual(11);
          expect(spec.b).toBeLessThanOrEqual(19);
          expect(spec.a).toBeLessThanOrEqual(5);
          expect(spec.bigFirst).toBe(false);
        }
        if (level === 'intermediate') expect(spec.b).toBeLessThanOrEqual(29);
        if (level === 'hard') expect(spec.b).toBeLessThanOrEqual(49);
        expect(spec.a * spec.b).toBeLessThan(500);
      }
    }
  });

  it('can split 6-9 as 5 + n when asked', () => {
    const random = seededRandom(4);
    const fives = Array.from({ length: 200 }, () => generateSplit('hard', random, true)).filter((spec) => spec.parts[0] === 5);
    expect(fives.length).toBeGreaterThan(20);
    for (const spec of fives) {
      expect(spec.b).toBeGreaterThanOrEqual(6);
      expect(spec.b).toBeLessThanOrEqual(9);
      expect(spec.parts[1]).toBe(spec.b - 5);
    }
  });

  it('computes values of sums of products, and the right split always equals the product', () => {
    expect(valueOf('7 × 10 + 7 × 4')).toBe(98);
    expect(valueOf('10 + 7 × 4')).toBe(38);
    const random = seededRandom(5);
    for (let i = 0; i < 200; i += 1) {
      const spec = generateSplit('hard', random, true);
      expect(valueOf(correctSplit(spec))).toBe(spec.a * spec.b);
      const wrong = splitDistractors(spec);
      expect(wrong.length).toBeGreaterThanOrEqual(3);
      for (const option of wrong) expect(valueOf(option)).not.toBe(spec.a * spec.b);
    }
  });

  it('every missing-number equation holds once the answer is put in', () => {
    const random = seededRandom(6);
    const kinds: MissingKind[] = ['part', 'first', 'second', 'whole'];
    for (let i = 0; i < 200; i += 1) {
      const spec = generateSplit('hard', random, true);
      const [p1, p2] = productsOf(spec);
      for (const kind of kinds) {
        const { math, answer } = missingEquation(spec, kind);
        const [left, right] = math.split(' = ');
        expect(right.includes('?') || left.includes('?'), math).toBe(true);
        const filled = (side: string) => valueOf(side.replace('?', String(answer)));
        expect(filled(left), math).toBe(filled(right));
        if (kind === 'first') expect(answer).toBe(p1);
        if (kind === 'second') expect(answer).toBe(p2);
        expect(wholeExpr(spec)).toContain(String(spec.a));
      }
    }
  });
});

describe('distributive property: activities', () => {
  it('steps: three boxes (two products and the total), the area model is built from the same numbers', () => {
    forEachQuestion(DIST_BUILDERS.g3DistSteps, 40, (question) => {
      const payload = question.payload!;
      const visual = payload.visual;
      expect(visual.kind).toBe('area');
      if (visual.kind !== 'area') return;
      const [p1, p2, total] = payload.answers!;
      expect(p1).toBe(visual.a * visual.parts[0]);
      expect(p2).toBe(visual.a * visual.parts[1]);
      expect(total).toBe(p1 + p2);
      expect(payload.rows).toHaveLength(3);
      expect(valueOf(payload.math!.split(' = ')[0])).toBe(total);
      expect(valueOf(payload.math!.split(' = ')[1])).toBe(total);
    });
  });

  it('missing: one number box, the picture agrees with the equation', () => {
    forEachQuestion(DIST_BUILDERS.g3DistMissing, 40, (question, level) => {
      const payload = question.payload!;
      expect(payload.response).toBe('entry');
      expect(payload.visual.kind).toBe('area');
      expect(payload.math).toContain('?');
      if (level === 'basic') expect(payload.visual.kind === 'area' && ['p1', 'p2'].includes(payload.visual.blank ?? '')).toBe(true);
    });
  });

  it('choose: four split expressions, only the one matching the rectangle is right, equivalents in either order are not offered twice', () => {
    forEachQuestion(DIST_BUILDERS.g3DistChoose, 40, (question) => {
      const payload = question.payload!;
      expect(payload.visual.kind === 'area' && payload.visual.inside).toBe('none');
      const target = valueOf(payload.math!);
      const equal = question.options.filter((option) => valueOf(option) === target);
      expect(equal).toEqual([question.answer]);
    });
  });

  it('is deterministic for a fixed seed', () => {
    const a = DIST_BUILDERS.g3DistSteps({ difficultyId: 'hard', count: 10 }, seededRandom(11)).map((q) => q.answer);
    const b = DIST_BUILDERS.g3DistSteps({ difficultyId: 'hard', count: 10 }, seededRandom(11)).map((q) => q.answer);
    expect(a).toEqual(b);
  });
});

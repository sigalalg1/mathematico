import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G5Difficulty, G5Payload } from '../types';
import type { G5Builder } from '../common';
import { parseNumber, valueGrader } from '../common';
import { addFrac, compare, fmtFrac, fmtMixed, fmtValue, frac, fromMixed, gcd, lcm, parseAnswer, reduce, sameValue, splitToken, subFrac, toMixed } from '../frac';
import { assertSoundEqualPicture, assertSoundExpand, assertSoundMix, assertSoundReduce, equalPictureBuilder, expandBuilder, generateEqualPicture, generateExpand, generateMix, generateReduce, mixBuilder, reduceBuilder } from '../equal';
import { assertSoundCommon, assertSoundCompare, assertSoundOrder, commonBuilder, compareBuilder, drawDenominators, generateCommon, generateCompare, generateOrder, orderBuilder, signOf } from '../compare';
import { addSubBuilder, assertSoundAddSub, assertSoundGap, assertSoundMixed, gapBuilder, generateAddSub, generateGap, generateMixed, mixedBuilder } from '../addSub';
import { assertSoundParts, assertSoundQuantity, assertSoundWeights, generateParts, generateQuantity, generateWeights, partsBuilder, quantityBuilder, weightsBuilder } from '../words';
import { assertSoundMixedNumbers, assertSoundOfQuantity, assertSoundQuotient, assertSoundSameDenominator, generateMixedNumbers, generateOfQuantity, generateQuotient, generateSameDenominator, mixedNumbersBuilder, ofQuantityBuilder, quotientBuilder, sameDenominatorBuilder } from '../review';

const LEVELS: G5Difficulty[] = ['basic', 'intermediate', 'hard'];

const BUILDERS: Record<string, G5Builder> = {
  equalPicture: equalPictureBuilder,
  expand: expandBuilder,
  reduce: reduceBuilder,
  mix: mixBuilder,
  common: commonBuilder,
  compare: compareBuilder,
  order: orderBuilder,
  addSub: addSubBuilder,
  gap: gapBuilder,
  mixed: mixedBuilder,
  parts: partsBuilder,
  weights: weightsBuilder,
  quantity: quantityBuilder,
  mixedNumbers: mixedNumbersBuilder,
  same: sameDenominatorBuilder,
  ofQuantity: ofQuantityBuilder,
  quotient: quotientBuilder,
};

function session(build: G5Builder, level: G5Difficulty, seed: number, count = 30): TrainingQuestion<G5Payload>[] {
  return build({ difficultyId: level, count }, seededRandom(seed));
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 400, seed = 11): void {
  const random = seededRandom(seed);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

describe('fraction arithmetic', () => {
  it('computes gcd, lcm, reduce, compare, add and subtract', () => {
    expect(gcd(12, 18)).toBe(6);
    expect(lcm(4, 6)).toBe(12);
    expect(reduce(frac(6, 15))).toEqual(frac(2, 5));
    expect(compare(frac(3, 4), frac(5, 6))).toBe(-1);
    expect(compare(frac(2, 4), frac(1, 2))).toBe(0);
    expect(addFrac(frac(1, 6), frac(3, 4))).toEqual(frac(11, 12));
    expect(sameValue(addFrac(frac(1, 6), frac(3, 4)), frac(11, 12))).toBe(true);
    expect(sameValue(subFrac(frac(5, 8), frac(1, 4)), frac(3, 8))).toBe(true);
  });

  it('converts between improper fractions and mixed numbers', () => {
    expect(toMixed(frac(11, 4))).toEqual({ w: 2, n: 3, d: 4 });
    expect(fromMixed({ w: 2, n: 3, d: 4 })).toEqual(frac(11, 4));
    expect(fmtMixed({ w: 2, n: 3, d: 4 })).toBe('2_3/4');
    expect(fmtMixed({ w: 3, n: 0, d: 4 })).toBe('3');
    expect(fmtValue(frac(11, 4))).toBe('2_3/4');
    expect(fmtValue(frac(3, 4))).toBe('3/4');
    expect(fmtFrac(frac(3, 4))).toBe('3/4');
  });

  it('reads typed answers: fractions, mixed numbers, whole numbers and Arabic-Indic digits', () => {
    expect(parseAnswer('3/4')).toEqual(frac(3, 4));
    expect(parseAnswer('2_3/4')).toEqual(frac(11, 4));
    expect(parseAnswer('٣/٤')).toEqual(frac(3, 4));
    expect(parseAnswer('2')).toEqual(frac(2, 1));
    expect(parseAnswer('3/0')).toBeNull();
    expect(parseAnswer('abc')).toBeNull();
    expect(parseAnswer('')).toBeNull();
    expect(splitToken('2_3/4')).toEqual({ whole: 2, n: 3, d: 4 });
    expect(splitToken('3/4')).toEqual({ whole: null, n: 3, d: 4 });
    expect(splitToken('x')).toBeNull();
    expect(parseNumber('٥')).toBe(5);
    expect(parseNumber('1.5')).toBeNull();
  });

  it('grades by value: equal fractions are accepted, wrong ones are not', () => {
    const grade = valueGrader(frac(3, 4));
    expect(grade('3/4')).toBe(true);
    expect(grade('6/8')).toBe(true);
    expect(grade('5/8')).toBe(false);
    expect(grade('3')).toBe(false);
    expect(grade('')).toBe(false);
  });

  it('the simplest-form grader wants lowest terms, the mixed-form grader wants wholes and a proper fraction', () => {
    const simplest = valueGrader(frac(2, 3), 'simplest');
    expect(simplest('2/3')).toBe(true);
    expect(simplest('4/6')).toBe(false);
    expect(simplest('3/4')).toBe(false);
    const mixed = valueGrader(frac(11, 4), 'mixedForm');
    expect(mixed('2_3/4')).toBe(true);
    expect(mixed('11/4')).toBe(false);
    expect(mixed('2_7/8')).toBe(false);
    expect(valueGrader(frac(8, 4), 'mixedForm')('2')).toBe(true);
  });
});

describe('every builder', () => {
  for (const [name, build] of Object.entries(BUILDERS)) {
    for (const level of LEVELS) {
      it(`${name} / ${level}: right count, unique ids, one correct answer, wrong options rejected`, () => {
        for (const seed of [1, 2, 3]) {
          const questions = session(build, level, seed);
          expect(questions).toHaveLength(30);
          expect(new Set(questions.map((question) => question.id)).size).toBe(30);
          for (const question of questions) {
            const payload = question.payload!;
            expect(question.options, question.id).toContain(question.answer);
            expect(question.options.length).toBeLessThanOrEqual(4);
            expect(new Set(question.options).size).toBe(question.options.length);
            const grade = question.grade ?? ((value: string) => value === question.answer);
            expect(grade(question.answer), `${question.id} accepts its own answer ${question.answer}`).toBe(true);
            if (payload.response === 'choice') {
              expect(question.options.length, question.id).toBeGreaterThanOrEqual(2);
              for (const option of question.options.filter((value) => value !== question.answer)) expect(grade(option), `${question.id} option ${option}`).toBe(false);
            } else {
              expect(question.options).toEqual([question.answer]);
              expect(grade('0')).toBe(false);
            }
          }
        }
      });
    }
  }

  it('is repeatable for a seed and varies between seeds', () => {
    for (const build of Object.values(BUILDERS)) {
      const a = session(build, 'intermediate', 7);
      const b = session(build, 'intermediate', 7);
      const c = session(build, 'intermediate', 8);
      expect(a.map((q) => q.prompt)).toEqual(b.map((q) => q.prompt));
      expect(a.map((q) => q.prompt)).not.toEqual(c.map((q) => q.prompt));
    }
  });

  it('never asks the identical question twice in a row', () => {
    for (const build of Object.values(BUILDERS)) {
      for (const level of LEVELS) {
        const questions = session(build, level, 5, 60);
        for (let i = 1; i < questions.length; i += 1) expect(`${questions[i].prompt}|${questions[i].answer}`).not.toBe(`${questions[i - 1].prompt}|${questions[i - 1].answer}`);
      }
    }
  });

  it('choice options of a fraction question are never equal in value to each other', () => {
    for (const build of Object.values(BUILDERS)) {
      for (const level of LEVELS) {
        for (const question of session(build, level, 9)) {
          if (question.payload!.response !== 'choice' || question.payload!.optionStyle !== 'text' || question.payload!.promptKey.endsWith('oddOne')) continue;
          const parsed = question.options.map((option) => parseAnswer(option));
          if (parsed.some((value) => value === null)) continue;
          if (!question.options.every((option) => option.includes('/'))) continue;
          for (let i = 0; i < parsed.length; i += 1) for (let j = i + 1; j < parsed.length; j += 1) expect(sameValue(parsed[i]!, parsed[j]!), `${question.id}: ${question.options.join(' ')}`).toBe(false);
        }
      }
    }
  });

  it('shows no fraction written with a slash in any instruction key (the view draws them stacked)', () => {
    for (const build of Object.values(BUILDERS)) for (const question of session(build, 'hard', 4, 10)) expect(question.payload!.promptKey).not.toMatch(/\//);
  });
});

describe('equal fractions, expanding, reducing', () => {
  for (const level of LEVELS) {
    it(`equal-picture specs are sound (${level})`, () => eachSpec((random) => generateEqualPicture(level, random), assertSoundEqualPicture));
    it(`expand specs are sound (${level})`, () => eachSpec((random) => generateExpand(level, random), (spec) => assertSoundExpand(spec, level)));
    it(`reduce specs are sound (${level})`, () => eachSpec((random) => generateReduce(level, random), assertSoundReduce));
    it(`expand-and-reduce specs are sound (${level})`, () => eachSpec((random) => generateMix(level, random), assertSoundMix));
  }

  it('basic expansion uses factor 2 or 3 and denominators up to 24', () => {
    eachSpec((random) => generateExpand('basic', random), (spec) => {
      expect([2, 3]).toContain(spec.k);
      expect(spec.base.d * spec.k).toBeLessThanOrEqual(24);
    });
  });

  it('expansion answers keep the value: a typed numerator is graded against the true equal fraction', () => {
    for (const question of session(expandBuilder, 'intermediate', 21, 60)) {
      const parts = /^(\d+)\/(\d+) = (\?|\d+)\/(\?|\d+)$/.exec(question.payload!.math ?? '');
      if (!parts || (parts[3] !== '?' && parts[4] !== '?')) continue;
      const [, n, d, rn, rd] = parts;
      const answer = Number(question.answer);
      const left = frac(Number(n), Number(d));
      const right = rn === '?' ? frac(answer, Number(rd)) : frac(Number(rn), answer);
      expect(sameValue(left, right), question.payload!.math).toBe(true);
      expect(question.grade!(String(answer + 1))).toBe(false);
      expect(question.grade!(`${answer}`)).toBe(true);
    }
  });

  it('reduction always starts from a fraction whose common factor is the factor asked, and ends in lowest terms', () => {
    eachSpec((random) => generateReduce('hard', random), (spec) => {
      expect(gcd(spec.small.n, spec.small.d)).toBe(1);
      expect(sameValue(spec.small, spec.big)).toBe(true);
    });
    for (const question of session(reduceBuilder, 'hard', 3, 80)) {
      if (!question.payload!.promptKey.endsWith('.simplest')) continue;
      const [n, d] = question.payload!.math!.split('/').map(Number);
      const answer = reduce(frac(n, d));
      expect(question.grade!(fmtFrac(answer))).toBe(true);
      if (answer.n !== n) expect(question.grade!(fmtFrac(frac(n, d)))).toBe(false);
    }
  });

  it('the "equal or not" question separates real equal fractions from look-alikes', () => {
    let yes = 0;
    let no = 0;
    for (const question of session(mixBuilder, 'intermediate', 31, 120)) {
      if (!question.payload!.promptKey.endsWith('equalOrNot')) continue;
      const [a, b] = question.payload!.math!.split(' ? ');
      const [an, ad] = a.split('/').map(Number);
      const [bn, bd] = b.split('/').map(Number);
      expect(question.answer).toBe(an * bd === bn * ad ? 'yes' : 'no');
      if (question.answer === 'yes') yes += 1;
      else no += 1;
    }
    expect(yes).toBeGreaterThan(3);
    expect(no).toBeGreaterThan(3);
  });
});

describe('common denominator, comparing, ordering', () => {
  for (const level of LEVELS) {
    it(`common-denominator specs are sound (${level})`, () => eachSpec((random) => generateCommon(level, random), assertSoundCommon));
    it(`comparison specs are sound (${level})`, () => eachSpec((random) => generateCompare(level, random), assertSoundCompare));
    it(`ordering specs are sound (${level})`, () => eachSpec((random) => generateOrder(level, random), assertSoundOrder));
  }

  it('a rewrite question never asks about a fraction already in the target denominator (5/12 = ?/12)', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateCommon(level, random), (spec) => {
        if (spec.kind !== 'rewrite') return;
        expect((spec.hidden === 0 ? spec.a : spec.b).d).not.toBe(spec.denominator);
      }, 1500);
    }
  });

  it('the denominator pair is different, and on the basic level one is a multiple of the other', () => {
    eachSpec((random) => drawDenominators('basic', random), ([b, d]) => {
      expect(b).not.toBe(d);
      expect(Math.max(b, d) % Math.min(b, d)).toBe(0);
    });
    for (const level of LEVELS) eachSpec((random) => drawDenominators(level, random), ([b, d]) => expect(b).not.toBe(d));
  });

  it('the smallest common denominator asked is the least common multiple', () => {
    for (const question of session(commonBuilder, 'hard', 14, 90)) {
      if (!question.payload!.promptKey.endsWith('smallest')) continue;
      const [a, b] = question.payload!.math!.split(' , ');
      expect(Number(question.answer)).toBe(lcm(Number(a.split('/')[1]), Number(b.split('/')[1])));
      expect(question.grade!(String(Number(question.answer) * 2))).toBe(false);
    }
  });

  it('comparison signs are right, mixed numbers appear only on the hard level, equal pairs appear from intermediate', () => {
    expect(signOf(frac(3, 4), frac(5, 6))).toBe('<');
    expect(signOf(frac(3, 4), frac(6, 8))).toBe('=');
    expect(signOf(frac(5, 4), frac(1, 2))).toBe('>');
    const kinds = new Set<string>();
    for (const level of LEVELS) {
      for (const question of session(compareBuilder, level, 17, 80)) {
        kinds.add(`${level}:${question.payload!.promptKey.endsWith('signMixed') ? 'mixed' : 'plain'}:${question.answer}`);
      }
    }
    expect(kinds.has('basic:mixed:<')).toBe(false);
    expect(kinds.has('intermediate:mixed:>')).toBe(false);
    expect([...kinds].some((key) => key.startsWith('hard:mixed'))).toBe(true);
    expect([...kinds].some((key) => key === 'intermediate:plain:=')).toBe(true);
    expect([...kinds].some((key) => key === 'basic:plain:=')).toBe(false);
  });

  it('ordering answers are strictly increasing', () => {
    for (const level of LEVELS) {
      for (const question of session(orderBuilder, level, 23, 40)) {
        const values = question.answer.split(' < ').map((text) => {
          const parsed = parseAnswer(text)!;
          return parsed.n / parsed.d;
        });
        expect(values[0]).toBeLessThan(values[1]);
        expect(values[1]).toBeLessThan(values[2]);
      }
    }
  });
});

describe('adding and subtracting fractions and mixed numbers', () => {
  for (const level of LEVELS) {
    it(`add/subtract specs are sound (${level})`, () => eachSpec((random) => generateAddSub(level, random), (spec) => assertSoundAddSub(spec, level)));
    it(`gap specs are sound (${level})`, () => eachSpec((random) => generateGap(level, random), assertSoundGap));
    it(`mixed-number specs are sound (${level})`, () => eachSpec((random) => generateMixed(level, random), assertSoundMixed));
  }

  it('the basic level stays below one whole and the subtraction results are positive', () => {
    eachSpec((random) => generateAddSub('basic', random), (spec) => {
      expect(spec.result.n).toBeLessThan(spec.result.d);
      expect(spec.result.n).toBeGreaterThan(0);
    });
  });

  it('a typed sum is graded by value, in any equal form, and a mixed result is asked with the mixed entry', () => {
    let mixedAsked = 0;
    for (const question of session(addSubBuilder, 'hard', 41, 60)) {
      const [a, op, b] = question.payload!.math!.replace(' = ?', '').split(' ');
      const [an, ad] = a.split('/').map(Number);
      const [bn, bd] = b.split('/').map(Number);
      const result = op === '+' ? addFrac(frac(an, ad), frac(bn, bd)) : subFrac(frac(an, ad), frac(bn, bd));
      expect(question.grade!(`${result.n}/${result.d}`)).toBe(true);
      expect(question.grade!(`${result.n + 1}/${result.d}`)).toBe(false);
      if (result.n >= result.d) {
        expect(question.payload!.response).toBe('mixed');
        mixedAsked += 1;
      } else {
        expect(question.payload!.response).toBe('fraction');
      }
    }
    expect(mixedAsked).toBeGreaterThan(0);
  });

  it('mixed-number questions on the basic level need no regrouping; later levels mostly do', () => {
    eachSpec((random) => generateMixed('basic', random), (spec) => expect(spec.regroup).toBe(false));
    let regroup = 0;
    eachSpec((random) => generateMixed('intermediate', random), (spec) => {
      if (spec.regroup) regroup += 1;
    }, 200);
    expect(regroup).toBeGreaterThan(150);
  });

  it('typed mixed answers: 1_3/4, 7/4 and 1_6/8 all equal; 1_1/4 does not', () => {
    const answer = frac(7, 4);
    const grade = valueGrader(answer);
    expect(grade('1_3/4')).toBe(true);
    expect(grade('7/4')).toBe(true);
    expect(grade('1_6/8')).toBe(true);
    expect(grade('1_1/4')).toBe(false);
  });
});

describe('word problems', () => {
  for (const level of LEVELS) {
    it(`parts specs are sound (${level})`, () => eachSpec((random) => generateParts(level, random), assertSoundParts));
    it(`weights specs are sound (${level})`, () => eachSpec((random) => generateWeights(level, random), assertSoundWeights));
    it(`quantity specs are sound (${level})`, () => eachSpec((random) => generateQuantity(level, random), assertSoundQuantity));
  }

  it('quantities are whole numbers of items within the level cap', () => {
    const caps = { basic: 60, intermediate: 120, hard: 360 } as const;
    for (const level of LEVELS) eachSpec((random) => generateQuantity(level, random), (spec) => expect(spec.total).toBeLessThanOrEqual(caps[level]));
  });

  it('the weight "is it enough" question compares the true total with the limit', () => {
    for (const question of session(weightsBuilder, 'intermediate', 51, 90)) {
      if (!question.payload!.promptKey.endsWith('enough')) continue;
      const p = question.payload!.promptParams as Record<string, string | number>;
      const [an, ad] = String(p.a).split('/').map(Number);
      const [bn, bd] = String(p.b).split('/').map(Number);
      const total = addFrac(frac(an * Number(p.ca), ad), frac(bn * Number(p.cb), bd));
      expect(question.answer).toBe(compare(total, frac(Number(p.limit), 1)) < 0 ? 'yes' : 'no');
    }
  });

  it('story numbers are passed as parameters, so the text and the answer share one source', () => {
    for (const question of session(partsBuilder, 'basic', 61, 20)) {
      const p = question.payload!.promptParams as Record<string, string>;
      expect(p.a).toMatch(/^\d+\/\d+$/);
      expect(p.b).toMatch(/^\d+\/\d+$/);
    }
    for (const question of session(quantityBuilder, 'hard', 62, 20)) expect(Number.isInteger(Number(question.answer))).toBe(true);
  });
});

describe('earlier-fractions review', () => {
  for (const level of LEVELS) {
    it(`mixed-number specs are sound (${level})`, () => eachSpec((random) => generateMixedNumbers(level, random), assertSoundMixedNumbers));
    it(`same-denominator specs are sound (${level})`, () => eachSpec((random) => generateSameDenominator(level, random), assertSoundSameDenominator));
    it(`fraction-of-quantity specs are sound (${level})`, () => eachSpec((random) => generateOfQuantity(level, random), assertSoundOfQuantity));
    it(`quotient specs are sound (${level})`, () => eachSpec((random) => generateQuotient(level, random), assertSoundQuotient));
  }

  it('"write as a mixed number" does not accept an improper fraction', () => {
    for (const question of session(mixedNumbersBuilder, 'intermediate', 71, 60)) {
      if (!question.payload!.promptKey.endsWith('toMixed')) continue;
      const [n, d] = question.payload!.math!.split('/').map(Number);
      expect(question.grade!(`${n}/${d}`)).toBe(false);
      expect(question.grade!(question.answer)).toBe(true);
    }
  });

  it('a fraction of a quantity is exact', () => {
    for (const question of session(ofQuantityBuilder, 'hard', 72, 60)) {
      const p = question.payload!.promptParams as Record<string, string | number>;
      const [n, d] = String(p.a ?? '1/1').split('/').map(Number);
      if (question.payload!.promptKey.endsWith('.of')) expect(Number(question.answer)).toBe((Number(p.total) * n) / d);
      else expect(Number(question.answer)).toBe((Number(p.part) * d) / n);
    }
  });

  it('sharing k things among m gives k/m, as a mixed number above one', () => {
    for (const question of session(quotientBuilder, 'hard', 73, 60)) {
      const p = question.payload!.promptParams as Record<string, number> | undefined;
      if (p?.k) expect(question.grade!(fmtValue(frac(p.k, p.m)))).toBe(true);
    }
  });
});

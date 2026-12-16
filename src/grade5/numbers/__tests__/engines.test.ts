import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G5Difficulty, G5Payload } from '../types';
import { fmt, fmtText, parseNumber, type G5Builder } from '../common';
import { TIMES10_BUILDERS, assertSoundEquiv, assertSoundScale, assertSoundWhole, generateEquiv, generateScale, generateWhole } from '../times10';
import { DIVISION_BUILDERS, assertSoundCheck, assertSoundDivision, generateCheck, generateDivision } from '../division';
import { ORDER_BUILDERS, assertSoundOrder, assertSoundParens, assertSoundSigns, evaluate, firstStep, generateOrder, generateParens, generateSigns, print } from '../order';
import { PRIME_BUILDERS, assertSoundFactorization, factorsOf, generateFactorization, isPrime, primeFactors } from '../primes';
import { AVERAGE_BUILDERS, assertSoundMean, assertSoundMedian, assertSoundMissing, assertSoundPick, generateMean, generateMedian, generateMissing, generatePick, mean, median } from '../average';
import { BIG_BUILDERS, assertSoundCompare, assertSoundEstimate, assertSoundPlace, assertSoundRound, generateCompare, generateEstimate, generatePlace, generateRound, groupPattern, roundLeading, roundTo } from '../bigNumbers';
import { ROMAN_BUILDERS, assertSoundRomanCalc, assertSoundRomanSeq, fromRoman, generateRomanCalc, generateRomanSeq, toRoman } from '../roman';
import { TIME_BUILDERS, assertSoundAfter, assertSoundClock, assertSoundDuration, fmtTime, generateAfter, generateClock, generateDuration, parseTime } from '../time';
import { WORD_BUILDERS, checkWord, generateWord, type WordSpec } from '../words';
import {
  ADDSUB_BUILDERS, COMPARE_BUILDERS, DECIMAL_BUILDERS, MUL_BUILDERS, assertSoundAdd, assertSoundAddMissing, assertSoundBuild, assertSoundChange, assertSoundMul, assertSoundPairs, assertSoundSplit,
  assertSoundSub, assertSoundWhich, checkCompareStory, generateAdd, generateAddMissing, generateBuild, generateChange, generateCompareStory, generateMul, generatePairs, generateSplit, generateSub, generateWhich,
} from '../book13';

const LEVELS: G5Difficulty[] = ['basic', 'intermediate', 'hard'];

const ALL_BUILDERS: Record<string, G5Builder> = {
  ...TIMES10_BUILDERS,
  ...DIVISION_BUILDERS,
  ...ORDER_BUILDERS,
  ...PRIME_BUILDERS,
  ...AVERAGE_BUILDERS,
  ...BIG_BUILDERS,
  ...ROMAN_BUILDERS,
  ...TIME_BUILDERS,
  ...WORD_BUILDERS,
  ...DECIMAL_BUILDERS,
  ...ADDSUB_BUILDERS,
  ...MUL_BUILDERS,
  ...COMPARE_BUILDERS,
};

function session(build: G5Builder, level: G5Difficulty, seed: number, count = 25): TrainingQuestion<G5Payload>[] {
  return build({ difficultyId: level, count }, seededRandom(seed));
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 300, seed = 11): void {
  const random = seededRandom(seed);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

describe('every Grade 5 numbers builder', () => {
  it('returns the asked count, unique ids, the answer among 2-4 distinct options and a graded answer', () => {
    expect(Object.keys(ALL_BUILDERS)).toHaveLength(44);
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        for (const seed of [1, 7, 2024]) {
          const questions = session(build, level, seed);
          expect(questions, `${id} ${level}`).toHaveLength(25);
          expect(new Set(questions.map((question) => question.id)).size).toBe(25);
          for (const question of questions) {
            const label = `${id} ${level} ${question.prompt}`;
            expect(question.options.length, label).toBeGreaterThanOrEqual(2);
            expect(question.options.length, label).toBeLessThanOrEqual(4);
            expect(new Set(question.options).size, label).toBe(question.options.length);
            expect(question.options, label).toContain(question.answer);
            const payload = question.payload!;
            expect(payload.promptKey.startsWith('grade5N.'), label).toBe(true);
            expect(payload.explainKey.startsWith('grade5N.'), label).toBe(true);
            if (payload.response === 'entry') {
              expect(question.grade, label).toBeTypeOf('function');
              expect(question.grade!(question.answer), label).toBe(true);
              expect(question.grade!(fmt(Number(question.answer))), label).toBe(true);
              expect(question.grade!(String(Number(question.answer) + 1)), label).toBe(false);
              expect(parseNumber(question.answer), label).not.toBeNull();
            }
            for (const wrong of question.options.filter((option) => option !== question.answer)) {
              if (question.grade) expect(question.grade(wrong), `${label} wrong ${wrong}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it('is repeatable for a fixed seed and different for another', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      const a = session(build, 'intermediate', 5, 10).map((question) => `${question.prompt}|${question.answer}`);
      const b = session(build, 'intermediate', 5, 10).map((question) => `${question.prompt}|${question.answer}`);
      const c = session(build, 'intermediate', 6, 10).map((question) => `${question.prompt}|${question.answer}`);
      expect(a, id).toEqual(b);
      expect(a, id).not.toEqual(c);
    }
  });

  it('draws varied questions (the fixed fallbacks are not what a session shows)', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        const prompts = new Set(session(build, level, 9, 40).map((question) => `${question.prompt}|${question.answer}`));
        expect(prompts.size, `${id} ${level}`).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it('never asks the identical question twice in a row', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        const questions = session(build, level, 3, 40);
        for (let i = 1; i < questions.length; i += 1) {
          const same = questions[i].prompt === questions[i - 1].prompt && questions[i].answer === questions[i - 1].answer && questions[i].payload!.promptKey === questions[i - 1].payload!.promptKey;
          expect(same, `${id} ${level} #${i}`).toBe(false);
        }
      }
    }
  });
});

describe('display helpers', () => {
  it('adds the thousands separator and reads typed numbers', () => {
    expect(fmt(1234567)).toBe('1,234,567');
    expect(fmt(999)).toBe('999');
    expect(fmtText('x 12345 + 7')).toBe('x 12,345 + 7');
    expect(parseNumber('1,250,000')).toBe(1250000);
    expect(parseNumber(' ٤٥ ')).toBe(45);
    expect(parseNumber('4.5')).toBeNull();
    expect(parseNumber('-4')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });
});

describe('x and divided by 10, 100, 1,000', () => {
  it('scale exercises are exact and stay in range', () => {
    for (const level of LEVELS) {
      for (const op of ['mul', 'div'] as const) eachSpec((random) => generateScale(op, level, random), (spec) => assertSoundScale(op, spec, level));
      eachSpec((random) => generateWhole(level, random), assertSoundWhole);
      eachSpec((random) => generateEquiv(level, random), assertSoundEquiv);
    }
  });
});

describe('long division', () => {
  it('always has a remainder smaller than the divisor and passes the check by multiplication', () => {
    for (const level of LEVELS) {
      for (const digits of [1, 2] as const) {
        eachSpec((random) => generateDivision(digits, level, random), (spec) => assertSoundDivision(spec, digits, level));
      }
      eachSpec((random) => generateCheck(level, random), assertSoundCheck);
    }
    const withRemainder = Array.from({ length: 200 }, (_, i) => generateDivision(2, 'intermediate', seededRandom(i + 1))).filter((spec) => spec.remainder > 0);
    expect(withRemainder.length).toBeGreaterThan(100);
  });

  it('the shown 417 : 13 example is 32 remainder 1', () => {
    expect(32 * 13 + 1).toBe(417);
  });
});

/** A small independent parser: the printed exercise must evaluate to the engine's value by the usual rules. */
function parseExercise(text: string): number {
  const tokens = text.replace(/,/g, '').match(/\d+|[+−×:()]/g) ?? [];
  let position = 0;
  const peek = () => tokens[position];
  const expression = (): number => {
    let value = term();
    while (peek() === '+' || peek() === '−') {
      const op = tokens[position++];
      const right = term();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  };
  const term = (): number => {
    let value = factor();
    while (peek() === '×' || peek() === ':') {
      const op = tokens[position++];
      const right = factor();
      value = op === '×' ? value * right : value / right;
    }
    return value;
  };
  const factor = (): number => {
    const token = tokens[position++];
    if (token === '(') {
      const value = expression();
      position += 1;
      return value;
    }
    return Number(token);
  };
  return expression();
}

describe('order of operations', () => {
  it('the printed exercise evaluates, by an independent parser, to the engine value', () => {
    for (const level of LEVELS) {
      eachSpec(
        (random) => generateOrder(level, random),
        (spec) => {
          assertSoundOrder(spec, level);
          expect(parseExercise(print(spec.tree))).toBe(spec.value);
          expect(evaluate(spec.tree)).toBe(spec.value);
          expect(firstStep(spec.tree)).not.toBeNull();
        },
        200,
      );
    }
  });

  it('prints the book exercise with the right value', () => {
    const tree = { op: '−' as const, left: 2_750_000, right: { op: '×' as const, left: 250_000, right: 4, paren: false }, paren: false };
    expect(print(tree)).toBe('2,750,000 − 250,000 × 4');
    expect(evaluate(tree)).toBe(1_750_000);
    expect(firstStep(tree)).toEqual({ op: '×', left: 250_000, right: 4 });
    const left = { op: '×' as const, left: { op: '+' as const, left: 2, right: 3, paren: true }, right: 4, paren: false };
    expect(print(left)).toBe('(2 + 3) × 4');
    expect(firstStep(left)).toEqual({ op: '+', left: 2, right: 3 });
  });

  it('the sign and bracket questions have exactly one correct option', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateSigns(level, random), assertSoundSigns, 120);
      eachSpec(
        (random) => generateParens(level, random),
        (spec) => {
          assertSoundParens(spec);
          for (const version of spec.versions) expect(parseExercise(version.text)).toBe(version.value);
        },
        120,
      );
    }
  });
});

describe('primes and factors', () => {
  it('knows the primes below 50 and the factorizations', () => {
    expect([...Array(50).keys()].filter(isPrime)).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]);
    expect(isPrime(1)).toBe(false);
    expect(primeFactors(60)).toEqual([2, 2, 3, 5]);
    expect(primeFactors(97)).toEqual([97]);
    expect(factorsOf(12)).toEqual([1, 2, 3, 4, 6, 12]);
    for (const level of LEVELS) eachSpec((random) => generateFactorization(level, random), assertSoundFactorization);
  });
});

describe('average and median', () => {
  it('whole-number answers and exactly one matching group', () => {
    expect(mean([4, 8, 12])).toBe(8);
    expect(median([3, 9, 5, 7, 1])).toBe(5);
    expect(median([4, 8, 2, 6])).toBe(5);
    for (const level of LEVELS) {
      eachSpec((random) => generateMean(level, random), assertSoundMean);
      eachSpec((random) => generateMedian(level, random), (spec) => assertSoundMedian(spec, level));
      eachSpec((random) => generateMissing(level, random), assertSoundMissing);
      eachSpec((random) => generatePick(level, random), assertSoundPick, 150);
    }
  });
});

describe('big numbers', () => {
  it('place value, comparing, rounding and estimating are sound', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generatePlace(level, random), assertSoundPlace);
      eachSpec((random) => generateCompare(level, random), assertSoundCompare);
      eachSpec((random) => generateRound(level, random), assertSoundRound);
      eachSpec((random) => generateEstimate(level, random), assertSoundEstimate);
    }
  });

  it('rounds halves up, and rounds to the leading digit', () => {
    expect(roundTo(345000, 10000)).toBe(350000);
    expect(roundTo(344999, 10000)).toBe(340000);
    expect(roundLeading(38420)).toBe(40000);
    expect(roundLeading(6950)).toBe(7000);
    expect(roundLeading(450)).toBe(500);
    expect(groupPattern('45398_05')).toBe('45,398,_05');
    expect(groupPattern('1234567')).toBe('1,234,567');
  });
});

describe('Roman numerals', () => {
  it('round-trips 1 to 3,999 in standard spelling', () => {
    for (let n = 1; n <= 3999; n += 1) expect(fromRoman(toRoman(n))).toBe(n);
    expect(toRoman(1999)).toBe('MCMXCIX');
    expect(toRoman(99)).toBe('XCIX');
    expect(toRoman(2055)).toBe('MMLV');
    expect(fromRoman('IC')).toBeNull();
    expect(fromRoman('IIII')).toBeNull();
    expect(fromRoman('XLII')).toBe(42);
  });

  it('calculations and sequences are sound', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateRomanCalc(level, random), assertSoundRomanCalc);
      eachSpec((random) => generateRomanSeq(level, random), assertSoundRomanSeq);
    }
    for (const q of session(ROMAN_BUILDERS.g5RomanCalc, 'basic', 4)) expect(fromRoman(q.answer)).not.toBeNull();
  });
});

describe('time', () => {
  it('formats and parses clock times', () => {
    expect(fmtTime(8 * 60 + 5)).toBe('08:05');
    expect(parseTime('09:58')).toBe(9 * 60 + 58);
    expect(parseTime('24:00')).toBeNull();
    for (const level of LEVELS) {
      eachSpec((random) => generateDuration(level, random), assertSoundDuration);
      eachSpec((random) => generateAfter(level, random), assertSoundAfter);
      eachSpec((random) => generateClock(level, random), assertSoundClock);
    }
  });
});

describe('word problems', () => {
  const chapters: WordSpec['chapter'][] = ['review', 'two', 'multi'];
  it('the answer and the inner answer match an independent recomputation from the printed numbers, in whole numbers', () => {
    for (const chapter of chapters) {
      for (const level of LEVELS) {
        eachSpec(
          (random) => generateWord(chapter, level, random),
          (spec) => {
            const check = checkWord(spec);
            expect(check.answer).toBe(spec.answer);
            expect(check.inner).toBe(spec.inner);
            expect(spec.chapter).toBe(chapter);
            expect(Number.isInteger(spec.answer) && spec.answer >= 1).toBe(true);
            if (spec.inner !== undefined) expect(Number.isInteger(spec.inner) && spec.inner >= 1).toBe(true);
          },
          400,
        );
      }
    }
  });
});

describe('book 13 decimal structure', () => {
  it('builds, finds and changes digits soundly', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateBuild(level, random), assertSoundBuild);
      eachSpec((random) => generateWhich(level, random), assertSoundWhich);
      eachSpec((random) => generateChange(level, random), assertSoundChange);
    }
  });
});

describe('book 13 column operations', () => {
  it('adds, subtracts, finds missing numbers and multiplies soundly', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateAdd(level, random), assertSoundAdd);
      eachSpec((random) => generateSub(level, random), assertSoundSub);
      eachSpec((random) => generateAddMissing(level, random), assertSoundAddMissing);
      eachSpec((random) => generateMul(level, random), assertSoundMul);
      eachSpec((random) => generateSplit(level, random), assertSoundSplit);
    }
  });
});

describe('book 13 comparison problems', () => {
  it('exactly one pair fits, and every story answer is recomputed from the printed numbers', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generatePairs(level, random), assertSoundPairs);
      eachSpec(
        (random) => generateCompareStory(level, random),
        (story) => {
          expect(checkCompareStory(story)).toBe(story.answer);
          expect(Number.isInteger(story.answer) && story.answer >= 1).toBe(true);
          expect(story.slips.every((slip) => slip !== story.answer)).toBe(true);
        },
        400,
      );
    }
  });
});

describe('layout limits (jsdom cannot measure, so the strings are bounded)', () => {
  it('no expression or option is long or holds a long unbreakable token, so it can wrap inside a 390px card', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        for (const seed of [3, 9, 31, 77, 123]) {
          for (const question of session(build, level, seed, 20)) {
            const texts = [question.payload?.math ?? '', question.payload?.math2 ?? '', ...question.options.map(String)];
            for (const text of texts) {
              const label = `${id} ${level} ${text}`;
              expect(text.length, label).toBeLessThanOrEqual(90);
              for (const token of text.split(/\s+/)) expect(token.length, label).toBeLessThanOrEqual(20);
            }
          }
        }
      }
    }
  });
});

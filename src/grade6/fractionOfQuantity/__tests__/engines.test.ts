import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { parseAnswer, sameValue, gcd, type Frac } from '../../../grade5/fractions/frac';
import type { G5Payload } from '../../../grade5/fractions/types';
import type { G6Builder, G6Difficulty } from '../common';
import {
  assertSoundCompute as assertQpCompute,
  assertSoundLeft,
  assertSoundMatch,
  assertSoundPart,
  assertSoundStory as assertQpStory,
  computeBuilder as qpComputeBuilder,
  generateCompute as generateQpCompute,
  generateLeft,
  generateMatch,
  generatePart,
  generateStory as generateQpStory,
  leftBuilder,
  matchBuilder,
  pictureBuilder as qpPictureBuilder,
  storyBuilder as qpStoryBuilder,
} from '../ofQuantity';
import {
  assertSoundCheck,
  assertSoundStory as assertWhStory,
  assertSoundWhole,
  checkBuilder,
  computeBuilder as whComputeBuilder,
  fromPartBuilder,
  generateCheck,
  generateCompute as generateWhCompute,
  generateFromPart,
  generateStory as generateWhStory,
  generateWhich,
  storyBuilder as whStoryBuilder,
  whichBuilder,
} from '../findWhole';
import {
  assertSoundCompare,
  assertSoundCount,
  assertSoundPicture,
  assertSoundStory as assertWfStory,
  compareBuilder,
  compareSign,
  countBuilder,
  generateCompare,
  generateCount,
  generatePicture,
  generateStory as generateWfStory,
  pictureBuilder as wfPictureBuilder,
  storyBuilder as wfStoryBuilder,
  UNIT_FACTOR,
} from '../whatFraction';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = {
  qpPicture: qpPictureBuilder,
  qpCompute: qpComputeBuilder,
  qpMatch: matchBuilder,
  qpLeft: leftBuilder,
  qpStory: qpStoryBuilder,
  whFromPart: fromPartBuilder,
  whCompute: whComputeBuilder,
  whWhich: whichBuilder,
  whCheck: checkBuilder,
  whStory: whStoryBuilder,
  wfPicture: wfPictureBuilder,
  wfCount: countBuilder,
  wfCompare: compareBuilder,
  wfStory: wfStoryBuilder,
};

type Q = TrainingQuestion<G5Payload>;

function eachQuestion(check: (question: Q, name: string, level: G6Difficulty) => void) {
  for (const [name, build] of Object.entries(BUILDERS)) {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of build({ difficultyId: level, count: 20 }, seededRandom(seed))) check(question, `${name}/${level}/${seed}/${question.prompt}`, level);
      }
    }
  }
}

function eachOf(build: G6Builder, check: (question: Q, level: G6Difficulty) => void, count = 30) {
  for (const level of LEVELS) for (const question of build({ difficultyId: level, count }, seededRandom(11))) check(question, level);
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 500) {
  const random = seededRandom(7);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

/** Reads a left-to-right expression such as `24 ÷ 4 × 3` with exact fractions, without using the engines' own helper. */
function evaluate(text: string): Frac {
  const tokens = text.split(' ');
  let n = Number(tokens[0]);
  let d = 1;
  for (let i = 1; i < tokens.length; i += 2) {
    const value = Number(tokens[i + 1]);
    if (tokens[i] === '×') n *= value;
    else d *= value;
  }
  return { n, d };
}

const params = (question: Q) => question.payload!.promptParams as Record<string, number | string>;
const frOf = (text: string | number): Frac => parseAnswer(String(text))!;

describe('Grade 6 fraction of a quantity: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer that is graded exactly', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      if (payload.response === 'choice') {
        if (payload.optionStyle === 'yesno') expect(question.options, label).toEqual(['yes', 'no']);
        else if (payload.optionStyle === 'sign') expect(question.options, label).toEqual(['<', '=', '>']);
        else {
          expect(question.options.length, label).toBe(4);
          if (payload.optionStyle === 'order') {
            // one calculation has the right value, the others do not
            const target = evaluate(question.answer);
            expect(question.options.filter((option) => sameValue(evaluate(option), target)), label).toEqual([question.answer]);
          } else {
            const answer = frOf(question.answer);
            expect(question.options.filter((option) => sameValue(frOf(option), answer)), label).toEqual([question.answer]);
          }
        }
      } else {
        expect(typeof question.grade, label).toBe('function');
        expect(question.options, label).toEqual([question.answer]);
        expect(question.grade!(question.answer), label).toBe(true);
        const answer = frOf(question.answer);
        expect(question.grade!(`${answer.n + 1}/${answer.d}`) && answer.d > 1, label).toBe(false);
        expect(question.grade!(String(answer.n + 1)) && answer.d === 1, label).toBe(false);
      }
      expect(payload.explainKey.startsWith('grade6Foq.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6Foq.'), label).toBe(true);
      for (const token of question.answer.match(/\d+/g) ?? []) expect(Number(token), label).toBeLessThan(10000);
    });
  });

  it('never shows the answer in the question text', () => {
    eachQuestion((question, label) => {
      const shown = `${question.payload!.math ?? ''} ${question.payload!.math2 ?? ''}`;
      expect(shown.includes(`= ${question.answer}`), label).toBe(false);
    });
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(name === 'whCheck' || name === 'wfCompare' ? 3 : 4);
    }
  });

  it('only the basic levels are multiple choice (apart from the choice-only activities)', () => {
    const choiceOnly = new Set(['qpMatch', 'whWhich', 'whCheck', 'wfCompare']);
    for (const [name, build] of Object.entries(BUILDERS)) {
      if (choiceOnly.has(name)) continue;
      for (const level of LEVELS) {
        for (const question of build({ difficultyId: level, count: 10 }, seededRandom(3))) {
          expect(question.payload!.response === 'choice', `${name}/${level}`).toBe(level === 'basic');
        }
      }
    }
  });
});

describe('Grade 6 fraction of a quantity: answers match an independent calculation', () => {
  it('picture: the coloured part of a strip standing for n units', () => {
    for (const level of LEVELS) eachSpec((random) => generatePart(level, random), assertSoundPart);
    eachOf(qpPictureBuilder, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'bar') throw new Error('a bar is drawn');
      const n = Number(params(question).n);
      expect(n % visual.parts).toBe(0);
      expect(Number(question.answer)).toBe((n / visual.parts) * visual.shaded);
    });
  });

  it('compute: a/b of n', () => {
    for (const level of LEVELS) eachSpec((random) => generateQpCompute(level, random), assertQpCompute);
    eachOf(qpComputeBuilder, (question) => {
      const [, a, b, n] = /^(\d+)\/(\d+) × (\d+) = \?$/.exec(question.payload!.math!)!.map(Number);
      expect((n * a) % b).toBe(0);
      expect(Number(question.answer) * b).toBe(n * a);
    });
  });

  it('match: the options are calculations and only the right one gives a/b of n', () => {
    for (const level of LEVELS) eachSpec((random) => generateMatch(level, random), assertSoundMatch);
    eachOf(matchBuilder, (question) => {
      const { f, n } = params(question) as { f: string; n: number };
      const fraction = frOf(f);
      const want = { n: n * fraction.n, d: fraction.d };
      expect(sameValue(evaluate(question.answer), want)).toBe(true);
      expect(question.options.filter((option) => sameValue(evaluate(option), want))).toHaveLength(1);
    });
  });

  it('left: the quantity minus every fraction taken from it', () => {
    for (const level of LEVELS) eachSpec((random) => generateLeft(level, random), assertSoundLeft);
    eachOf(leftBuilder, (question, level) => {
      const { n, f1, f2 } = params(question) as { n: number; f1: string; f2?: string };
      const first = frOf(f1);
      const second = f2 ? frOf(f2) : { n: 0, d: 1 };
      // n * (1 - f1 - f2) over the common denominator
      const left = { n: n * (first.d * second.d - first.n * second.d - second.n * first.d), d: first.d * second.d };
      expect(sameValue(frOf(question.answer), left)).toBe(true);
      expect(Number(question.answer)).toBeGreaterThan(0);
      if (level === 'basic') expect(f2).toBeUndefined();
      if (level === 'intermediate') expect(frOf(f1).d).toBe(frOf(f2!).d);
      if (level === 'hard') expect(frOf(f1).d).not.toBe(frOf(f2!).d);
    });
  });

  it('story: one fraction of the quantity, or how much more one share is than another', () => {
    for (const level of LEVELS) eachSpec((random) => generateQpStory(level, random), assertQpStory);
    eachOf(qpStoryBuilder, (question, level) => {
      const p = params(question) as { n: number; f?: string; f1?: string; f2?: string };
      if (p.f) {
        const f = frOf(p.f);
        expect(Number(question.answer) * f.d).toBe(p.n * f.n);
        expect(level).not.toBe('hard');
      } else {
        const f1 = frOf(p.f1!);
        const f2 = frOf(p.f2!);
        const more = { n: p.n * (f2.n * f1.d - f1.n * f2.d), d: f1.d * f2.d };
        expect(more.n).toBeGreaterThan(0);
        expect(sameValue(frOf(question.answer), more)).toBe(true);
        expect(level).toBe('hard');
      }
    });
  });
});

describe('Grade 6 finding the whole: answers match an independent calculation', () => {
  it('fromPart: the known amount over the coloured cells, times all the cells', () => {
    for (const level of LEVELS) eachSpec((random) => generateFromPart(level, random), assertSoundWhole);
    eachOf(fromPartBuilder, (question, level) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'bar') throw new Error('a bar is drawn');
      const p = Number(params(question).p);
      expect(p % visual.shaded).toBe(0);
      expect(Number(question.answer)).toBe((p / visual.shaded) * visual.parts);
      if (level === 'basic') expect(visual.shaded).toBe(1);
      else expect(visual.shaded).toBeGreaterThan(1);
    });
  });

  it('compute: the missing number in a/b × ? = p', () => {
    for (const level of LEVELS) eachSpec((random) => generateWhCompute(level, random), assertSoundWhole);
    eachOf(whComputeBuilder, (question) => {
      const [, a, b, p] = /^(\d+)\/(\d+) × \? = (\d+)$/.exec(question.payload!.math!)!.map(Number);
      expect(Number(question.answer) * a).toBe(p * b);
    });
  });

  it('which: only one calculation gives the number whose a/b is p', () => {
    for (const level of LEVELS) eachSpec((random) => generateWhich(level, random), assertSoundWhole);
    eachOf(whichBuilder, (question) => {
      const { f, p } = params(question) as { f: string; p: number };
      const fraction = frOf(f);
      const want = { n: p * fraction.d, d: fraction.n };
      expect(sameValue(evaluate(question.answer), want)).toBe(true);
      expect(question.options.filter((option) => sameValue(evaluate(option), want))).toHaveLength(1);
    });
  });

  it('check: yes exactly when the suggested number is the whole, and both answers occur', () => {
    for (const level of LEVELS) eachSpec((random) => generateCheck(level, random), assertSoundCheck);
    const seen = new Set<string>();
    eachOf(checkBuilder, (question) => {
      const { f, p, g } = params(question) as { f: string; p: number; g: number };
      const fraction = frOf(f);
      expect(question.answer).toBe(g * fraction.n === p * fraction.d ? 'yes' : 'no');
      seen.add(question.answer);
    }, 60);
    expect([...seen].sort()).toEqual(['no', 'yes']);
  });

  it('story: the whole from a part, or from what was left after a part was taken out', () => {
    for (const level of LEVELS) eachSpec((random) => generateWhStory(level, random), assertWhStory);
    eachOf(whStoryBuilder, (question, level) => {
      const p = params(question) as { p: number; f?: string; s?: string };
      const known = p.f ? frOf(p.f) : { n: frOf(p.s!).d - frOf(p.s!).n, d: frOf(p.s!).d };
      expect(Number(question.answer) * known.n).toBe(p.p * known.d);
      expect(level === 'hard').toBe(Boolean(p.s));
    });
  });
});

describe('Grade 6 which fraction: answers match an independent calculation', () => {
  it('picture: coloured cells over all cells, in lowest terms from the second level', () => {
    for (const level of LEVELS) eachSpec((random) => generatePicture(level, random), assertSoundPicture);
    eachOf(wfPictureBuilder, (question, level) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'bar') throw new Error('a bar is drawn');
      expect(sameValue(frOf(question.answer), { n: visual.shaded, d: visual.parts })).toBe(true);
      expect(gcd(frOf(question.answer).n, frOf(question.answer).d)).toBe(1);
      expect(gcd(visual.shaded, visual.parts) > 1).toBe(level !== 'basic');
    });
  });

  it('count: part over whole, in lowest terms, and a proper fraction', () => {
    for (const level of LEVELS) eachSpec((random) => generateCount(level, random), assertSoundCount);
    eachOf(countBuilder, (question) => {
      const { p, w } = params(question) as { p: number; w: number };
      expect(sameValue(frOf(question.answer), { n: p, d: w })).toBe(true);
      expect(frOf(question.answer).n).toBeLessThan(frOf(question.answer).d);
    });
  });

  it('compare: the sign is right, equal parts only on the hard level', () => {
    for (const level of LEVELS) eachSpec((random) => generateCompare(level, random), assertSoundCompare);
    let equal = 0;
    eachSpec((random) => generateCompare('hard', random), (spec) => {
      if (compareSign(spec) === '=') equal += 1;
      expect(compareSign(spec)).toBe(spec.a1 * spec.b2 === spec.a2 * spec.b1 ? '=' : spec.a1 * spec.b2 < spec.a2 * spec.b1 ? '<' : '>');
    });
    expect(equal).toBeGreaterThan(0);
    eachOf(compareBuilder, (question, level) => {
      const { a1, b1, a2, b2 } = params(question) as Record<string, number>;
      const cross = a1 * b2 - a2 * b1;
      expect(question.answer).toBe(cross === 0 ? '=' : cross < 0 ? '<' : '>');
      if (level !== 'hard') expect(question.answer).not.toBe('=');
      if (level === 'basic') expect(b1).toBe(b2);
    });
  });

  it('story: part over whole after converting to one unit', () => {
    for (const level of LEVELS) eachSpec((random) => generateWfStory(level, random), assertWfStory);
    let mixedUnits = 0;
    eachOf(wfStoryBuilder, (question, level) => {
      const { p, w } = params(question) as { p: number; w: number };
      const thing = question.prompt.split(' ')[1] as keyof typeof UNIT_FACTOR | string;
      const factor = thing in UNIT_FACTOR ? UNIT_FACTOR[thing as keyof typeof UNIT_FACTOR] : 1;
      if (factor > 1) mixedUnits += 1;
      expect(sameValue(frOf(question.answer), { n: p, d: w * factor })).toBe(true);
      expect(frOf(question.answer).n).toBeLessThan(frOf(question.answer).d);
      expect(factor > 1).toBe(level === 'hard');
    }, 40);
    expect(mixedUnits).toBeGreaterThan(20);
  });

  it('typed fractions need the lowest terms', () => {
    for (const question of countBuilder({ difficultyId: 'intermediate', count: 20 }, seededRandom(10))) {
      const answer = frOf(question.answer);
      expect(question.grade!(`${answer.n * 2}/${answer.d * 2}`)).toBe(false);
      expect(question.grade!(question.answer)).toBe(true);
    }
  });
});

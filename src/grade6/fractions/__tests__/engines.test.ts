import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { parseAnswer, sameValue, gcd } from '../../../grade5/fractions/frac';
import type { G5Payload } from '../../../grade5/fractions/types';
import type { G6Builder, G6Difficulty } from '../common';
import {
  assertSoundCompare,
  assertSoundMixed as assertQuotMixed,
  assertSoundShare,
  assertSoundStory as assertQuotStory,
  assertSoundWrite,
  compareBuilder,
  compareSign,
  generateCompare,
  generateMixed as generateQuotMixed,
  generateShare,
  generateStory as generateQuotStory,
  generateWrite,
  mixedBuilder as quotMixedBuilder,
  shareBuilder,
  storyBuilder as quotStoryBuilder,
  writeBuilder,
} from '../quotient';
import {
  assertSoundCancel,
  assertSoundCompute,
  assertSoundMixed,
  assertSoundStory,
  assertSoundUnit,
  cancelBuilder,
  computeBuilder,
  generateCancel,
  generateCompute,
  generateMixed,
  generateStory,
  generateUnit,
  mixedBuilder,
  storyBuilder,
  unitBuilder,
} from '../timesWhole';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = {
  quotShare: shareBuilder,
  quotWrite: writeBuilder,
  quotMixed: quotMixedBuilder,
  quotCompare: compareBuilder,
  quotStory: quotStoryBuilder,
  fwUnit: unitBuilder,
  fwCompute: computeBuilder,
  fwMixed: mixedBuilder,
  fwCancel: cancelBuilder,
  fwStory: storyBuilder,
};

function eachQuestion(check: (question: TrainingQuestion<G5Payload>, name: string, level: G6Difficulty) => void) {
  for (const [name, build] of Object.entries(BUILDERS)) {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of build({ difficultyId: level, count: 20 }, seededRandom(seed))) check(question, `${name}/${level}/${seed}/${question.prompt}`, level);
      }
    }
  }
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 500) {
  const random = seededRandom(7);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

describe('Grade 6 fractions: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer that is graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      if (payload.response === 'choice') {
        expect(question.options.length, label).toBeGreaterThanOrEqual(3);
        if (payload.optionStyle === 'text') {
          // fractions, mixed and whole numbers: exactly one option has the answer's value
          const answer = parseAnswer(question.answer);
          expect(answer, label).not.toBeNull();
          const same = question.options.filter((option) => {
            const value = parseAnswer(option);
            return value !== null && sameValue(value, answer!);
          });
          expect(same, label).toEqual([question.answer]);
        }
      } else {
        expect(typeof question.grade, label).toBe('function');
        expect(question.options, label).toEqual([question.answer]);
        expect(question.grade!(question.answer), label).toBe(true);
        const answer = parseAnswer(question.answer);
        if (answer) {
          expect(question.grade!(`${answer.n + 1}/${answer.d}`), label).toBe(false);
          expect(question.grade!(`${answer.n}/${answer.d + 1}`), label).toBe(false);
        }
      }
      expect(payload.explainKey.startsWith('grade6Fractions.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6Fractions.'), label).toBe(true);
      // fractions stay small enough to be typed (four digits) and to be drawn
      for (const token of question.answer.match(/\d+/g) ?? []) expect(Number(token), label).toBeLessThan(1000);
    });
  });

  it('shows no answer in the question: the math line and prompt never contain the answer text as a fraction', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      if (payload.response === 'choice' && payload.optionStyle !== 'text') return;
      const shown = `${payload.math ?? ''} ${payload.math2 ?? ''}`;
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
      expect(new Set(a).size, name).toBeGreaterThan(4);
    }
  });
});

describe('Grade 6 fractions: quotient generators stay in range and give single answers', () => {
  it('share, write, mixed, compare and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateShare(level, random), (spec) => {
        assertSoundShare(spec);
        expect(spec.m).toBeLessThanOrEqual(level === 'basic' ? 6 : level === 'intermediate' ? 9 : 12);
        if (level === 'basic') expect(spec.k).toBeLessThan(spec.m);
        if (level !== 'basic') expect(spec.k % spec.m).not.toBe(0);
      });
      eachSpec((random) => generateWrite(level, random), assertSoundWrite);
      eachSpec((random) => generateQuotMixed(level, random), (spec) => {
        assertQuotMixed(spec);
        expect(spec.k / spec.m).toBeGreaterThan(1);
      });
      eachSpec((random) => generateCompare(level, random), (spec) => {
        assertSoundCompare(spec);
        if (level !== 'hard') expect(compareSign(spec)).not.toBe('=');
      });
      eachSpec((random) => generateQuotStory(level, random), assertQuotStory);
    }
  });

  it('only the hard compare level asks about equal results, and the sign is right', () => {
    let equal = 0;
    eachSpec((random) => generateCompare('hard', random), (spec) => {
      if (compareSign(spec) === '=') equal += 1;
      expect(compareSign(spec)).toBe(spec.k1 * spec.m2 === spec.k2 * spec.m1 ? '=' : spec.k1 * spec.m2 < spec.k2 * spec.m1 ? '<' : '>');
    });
    expect(equal).toBeGreaterThan(50);
  });

  it('draws the strips of the basic share question from the same numbers as the answer', () => {
    for (const seed of SEEDS) {
      for (const question of shareBuilder({ difficultyId: 'basic', count: 20 }, seededRandom(seed))) {
        const payload = question.payload!;
        expect(payload.visual.kind).toBe('strips');
        if (payload.visual.kind !== 'strips') continue;
        expect(payload.promptParams).toEqual({ k: payload.visual.wholes, m: payload.visual.parts });
        expect(payload.visual.wholes).toBeLessThanOrEqual(4);
        expect(question.answer).toBe(`${payload.visual.wholes}/${payload.visual.parts}`);
      }
    }
  });

  it('accepts a mixed number in the form the question asks for, and only that', () => {
    const [question] = quotMixedBuilder({ difficultyId: 'hard', count: 1 }, seededRandom(3)).filter((q) => q.payload!.response === 'mixed');
    expect(question).toBeDefined();
    const [k, m] = question.prompt.split(' ').slice(1).map(Number);
    const whole = Math.floor(k / m);
    const rest = k % m;
    const g = gcd(rest, m);
    expect(question.grade!(`${whole}_${rest / g}/${m / g}`)).toBe(true);
    expect(question.grade!(`${k}/${m}`)).toBe(false);
    if (g > 1) expect(question.grade!(`${whole}_${rest}/${m}`)).toBe(false);
  });
});

describe('Grade 6 fractions: times-a-whole-number answers match an independent calculation', () => {
  it('unit: n jumps of one b-th', () => {
    for (const level of LEVELS) eachSpec((random) => generateUnit(level, random), assertSoundUnit);
    for (const level of LEVELS) {
      for (const question of unitBuilder({ difficultyId: level, count: 30 }, seededRandom(5))) {
        const [, n, b] = /^(\d+) × 1\/(\d+)/.exec(question.payload!.math!)!.map(Number);
        expect(sameValue(parseAnswer(question.answer)!, { n, d: b }), question.prompt).toBe(true);
      }
    }
  });

  it('compute: a/b times n', () => {
    for (const level of LEVELS) eachSpec((random) => generateCompute(level, random), assertSoundCompute);
    for (const level of LEVELS) {
      for (const question of computeBuilder({ difficultyId: level, count: 30 }, seededRandom(6))) {
        const [, a, b, n] = /^(\d+)\/(\d+) × (\d+)/.exec(question.payload!.math!)!.map(Number);
        expect(sameValue(parseAnswer(question.answer)!, { n: a * n, d: b }), question.prompt).toBe(true);
      }
    }
  });

  it('mixed: a mixed number times n, never a whole number', () => {
    for (const level of LEVELS) eachSpec((random) => generateMixed(level, random), assertSoundMixed);
    for (const level of LEVELS) {
      for (const question of mixedBuilder({ difficultyId: level, count: 30 }, seededRandom(7))) {
        const [, w, a, b, n] = /^(\d+)_(\d+)\/(\d+) × (\d+)/.exec(question.payload!.math!)!.map(Number);
        expect(sameValue(parseAnswer(question.answer)!, { n: (w * b + a) * n, d: b }), question.prompt).toBe(true);
        expect(question.answer).toMatch(/\//);
      }
    }
  });

  it('cancel and missing factor: the whole number shares a factor, and the missing factor is unique', () => {
    for (const level of LEVELS) eachSpec((random) => generateCancel(level, random), assertSoundCancel);
    for (const level of LEVELS) {
      for (const question of cancelBuilder({ difficultyId: level, count: 40 }, seededRandom(8))) {
        const math = question.payload!.math!;
        const missing = /^(\d+)\/(\d+) × \? = (\d+)$/.exec(math);
        if (missing) {
          const [, a, b, product] = missing.map(Number);
          const answer = Number(question.answer);
          expect((a * answer) / b).toBe(product);
          expect(question.grade!(String(answer + 1))).toBe(false);
        } else {
          const [, n, a, b] = /^(\d+) × (\d+)\/(\d+)/.exec(math)!.map(Number);
          expect(gcd(n, b)).toBeGreaterThan(1);
          expect(sameValue(parseAnswer(question.answer)!, { n: a * n, d: b }), question.prompt).toBe(true);
        }
      }
    }
  });

  it('story: the amount each time (a fraction or a mixed number) times the number of times', () => {
    for (const level of LEVELS) eachSpec((random) => generateStory(level, random), assertSoundStory);
    for (const level of LEVELS) {
      for (const question of storyBuilder({ difficultyId: level, count: 30 }, seededRandom(9))) {
        const { f, n } = question.payload!.promptParams as { f: string; n: number };
        const per = parseAnswer(f)!;
        expect(sameValue(parseAnswer(question.answer)!, { n: per.n * n, d: per.d }), question.prompt).toBe(true);
        if (level === 'hard') expect(f).toMatch(/^\d+_\d+\/\d+$/);
      }
    }
  });

  it('typed answers are graded by value, and by lowest terms where the prompt asks for it', () => {
    const hard = computeBuilder({ difficultyId: 'hard', count: 20 }, seededRandom(10));
    for (const question of hard) {
      const answer = parseAnswer(question.answer)!;
      expect(gcd(answer.n, answer.d)).toBe(1);
      expect(question.grade!(`${answer.n * 2}/${answer.d * 2}`)).toBe(false);
    }
    const easy = computeBuilder({ difficultyId: 'intermediate', count: 20 }, seededRandom(10)).filter((q) => q.payload!.response !== 'choice');
    for (const question of easy) {
      const answer = parseAnswer(question.answer)!;
      expect(question.grade!(`${answer.n * 2}/${answer.d * 2}`)).toBe(true);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { fmtFrac, gcd, parseAnswer, sameValue } from '../../../grade5/fractions/frac';
import type { G5Payload } from '../../../grade5/fractions/types';
import type { G6Builder, G6Difficulty } from '../common';
import {
  assertSoundCompute,
  assertSoundHowMany,
  assertSoundInverse,
  assertSoundShare,
  assertSoundStory,
  checkEquations,
  computeBuilder,
  generateCompute,
  generateHowMany,
  generateInverse,
  generateShare,
  generateStory,
  howManyBuilder,
  inverseBuilder,
  shareBuilder,
  storyBuilder,
} from '../divWhole';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = { share: shareBuilder, compute: computeBuilder, howMany: howManyBuilder, inverse: inverseBuilder, story: storyBuilder };

function eachQuestion(check: (question: TrainingQuestion<G5Payload>, label: string, level: G6Difficulty) => void) {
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

/** Parses a number, a fraction `a/b` or a mixed number `w_a/b` from the question prompt. */
const value = (text: string) => parseAnswer(text)!;
const divide = (p: { n: number; d: number }, n: number) => ({ n: p.n, d: p.d * n });

describe('Grade 6 fraction ÷ whole: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer that is graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      if (payload.response === 'choice') {
        expect(question.options.length, label).toBeGreaterThanOrEqual(3);
        if (payload.optionStyle === 'text') {
          const answer = parseAnswer(question.answer)!;
          const same = question.options.filter((option) => {
            const v = parseAnswer(option);
            return v !== null && sameValue(v, answer);
          });
          expect(same, label).toEqual([question.answer]);
        } else {
          expect(question.options.length, label).toBe(4);
        }
      } else {
        expect(typeof question.grade, label).toBe('function');
        expect(question.options, label).toEqual([question.answer]);
        expect(question.grade!(question.answer), label).toBe(true);
        const answer = parseAnswer(question.answer)!;
        expect(question.grade!(`${answer.n + 1}/${answer.d}`), label).toBe(false);
        expect(question.grade!(`${answer.n}/${answer.d + 1}`), label).toBe(false);
      }
      expect(payload.explainKey.startsWith('grade6DivWhole.divWhole.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6DivWhole.divWhole.'), label).toBe(true);
      for (const token of question.answer.match(/\d+/g) ?? []) expect(Number(token), label).toBeLessThan(1000);
    });
  });

  it('shows no answer in the question', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      if (payload.response === 'choice' && payload.optionStyle !== 'text') return;
      const escaped = question.answer.replace(/[/_]/g, (c) => `\\${c}`);
      expect(new RegExp(`= ${escaped}(?![\\d/_])`).test(`${payload.math ?? ''} ${payload.math2 ?? ''}`), label).toBe(false);
    });
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(3);
    }
  });
});

describe('Grade 6 fraction ÷ whole: answers match an independent calculation', () => {
  it('share: the jug picture and the answer come from the same numbers', () => {
    for (const level of LEVELS) eachSpec((random) => generateShare(level, random), assertSoundShare);
    eachSpec((random) => generateShare('basic', random), (spec) => expect(spec.a % spec.n).toBe(0));
    eachSpec((random) => generateShare('intermediate', random), (spec) => expect(spec.a % spec.n).not.toBe(0));
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of shareBuilder({ difficultyId: level, count: 20 }, seededRandom(seed))) {
          const [, a, b, n] = question.prompt.split(' ').map(Number);
          expect(sameValue(parseAnswer(question.answer)!, divide({ n: a, d: b }, n)), question.prompt).toBe(true);
          expect(question.payload!.math).toBe(`${a}/${b} ÷ ${n} = ?`);
          const visual = question.payload!.visual;
          if (visual.kind === 'jug') expect([visual.parts, visual.level]).toEqual([b, a]);
          else expect(level).toBe('hard');
          if (level === 'hard') expect(gcd(parseAnswer(question.answer)!.n, parseAnswer(question.answer)!.d)).toBe(1);
        }
      }
    }
  });

  it('compute: a fraction or a mixed number divided by n', () => {
    for (const level of LEVELS) eachSpec((random) => generateCompute(level, random), assertSoundCompute);
    for (const level of LEVELS) {
      for (const question of computeBuilder({ difficultyId: level, count: 40 }, seededRandom(6))) {
        const [, shown, n] = /^compute (\S+) (\d+)$/.exec(question.prompt)!;
        const p = value(shown);
        expect(sameValue(parseAnswer(question.answer)!, divide(p, Number(n))), question.prompt).toBe(true);
        if (level === 'hard') expect(shown).toMatch(/_/);
      }
    }
  });

  it('howMany: the pieces counted by repeated subtraction', () => {
    for (const level of LEVELS) eachSpec((random) => generateHowMany(level, random), (spec) => assertSoundHowMany(spec, level));
    for (const level of LEVELS) {
      for (const question of howManyBuilder({ difficultyId: level, count: 40 }, seededRandom(11))) {
        const [, n, a, b] = question.prompt.split(' ').map(Number);
        // n / (a/b): count the pieces of size a/b that fit, one at a time, in b-ths
        let left = n * b;
        let pieces = 0;
        while (left >= a) {
          left -= a;
          pieces += 1;
        }
        const answer = parseAnswer(question.answer)!;
        expect(sameValue(answer, { n: pieces * a + left, d: a }), question.prompt).toBe(true);
        if (level === 'hard') expect(left).toBeGreaterThan(0);
        else expect(left).toBe(0);
      }
    }
  });

  it('inverse: exactly one of the four equations holds, and the missing numbers are unique', () => {
    for (const level of LEVELS) eachSpec((random) => generateInverse(level, random), assertSoundInverse);
    eachSpec((random) => generateInverse('basic', random), (spec) => {
      const p = { n: spec.a, d: spec.b };
      const r = divide(p, spec.n);
      // evaluate each equation exactly: left side against right side
      const holds = [
        r.n * spec.n * p.d === p.n * r.d, // r × n = p
        r.n * p.d === p.n * r.d * spec.n, // r ÷ n = p
        p.n * spec.n * r.d === r.n * p.d, // p × n = r
        r.n * p.n === spec.n * r.d * p.d, // r × p = n
      ];
      expect(holds).toEqual([true, false, false, false]);
      expect(checkEquations(p, r, spec.n).map((e) => e.holds)).toEqual(holds);
    });
    for (const level of LEVELS) {
      for (const question of inverseBuilder({ difficultyId: level, count: 40 }, seededRandom(12))) {
        const math = question.payload!.math!;
        const factor = /^\? × (\d+) = (\S+)$/.exec(math);
        const divisor = /^(\S+) ÷ \? = (\S+)$/.exec(math);
        if (factor) {
          expect(sameValue(parseAnswer(question.answer)!, divide(value(factor[2]), Number(factor[1])))).toBe(true);
          expect(question.grade!(question.answer)).toBe(true);
        } else if (divisor) {
          const n = Number(question.answer);
          expect(sameValue(divide(value(divisor[1]), n), value(divisor[2])), math).toBe(true);
          expect(question.grade!(String(n + 1))).toBe(false);
        } else {
          expect(level).toBe('basic');
          const equation = /^(\S+) × (\d+) = (\S+)$/.exec(question.answer)!;
          const [, r, n, p] = equation;
          expect(sameValue({ n: value(r).n * Number(n), d: value(r).d }, value(p))).toBe(true);
        }
      }
    }
  });

  it('story: sharing or cutting, with the amounts from the prompt parameters', () => {
    for (const level of LEVELS) eachSpec((random) => generateStory(level, random), assertSoundStory);
    const kinds = new Set<string>();
    for (const level of LEVELS) {
      for (const question of storyBuilder({ difficultyId: level, count: 40 }, seededRandom(13))) {
        const { f, n } = question.payload!.promptParams as { f: string; n: number };
        const kind = question.payload!.promptKey.split('.')[3];
        kinds.add(kind);
        const expected = kind === 'share' ? divide(value(f), n) : { n: n * value(f).d, d: value(f).n };
        expect(sameValue(parseAnswer(question.answer)!, expected), question.prompt).toBe(true);
        if (level === 'basic') expect(kind).toBe('share');
      }
    }
    expect([...kinds].sort()).toEqual(['cut', 'share']);
  });

  it('formats fractions the way the view draws them', () => {
    expect(fmtFrac({ n: 3, d: 8 })).toBe('3/8');
  });
});

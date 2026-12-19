import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { G6Builder } from '../common';
import {
  assertSoundCompare,
  assertSoundDistance,
  assertSoundSpeed,
  assertSoundTime,
  compareBuilder,
  distanceBuilder,
  generateCompare,
  generateDistance,
  generateSpeed,
  generateTime,
  speedBuilder,
  timeBuilder,
} from '../motion';
import {
  assertSoundEval,
  assertSoundMissing,
  assertSoundOrder,
  assertSoundParens,
  evalBuilder,
  generateEval,
  generateMissing,
  generateOrder,
  generateParens,
  missingBuilder,
  orderBuilder,
  parensBuilder,
} from '../mixed';
import { assertSoundProblem, generateProblem, innerBuilder, multiBuilder, solve, twoStepBuilder, type Kind } from '../multi';
import { eachSpec, expectSound, LEVELS, SEEDS, scaled } from '../../decimalOps/__tests__/support';

const MOTION: Record<string, G6Builder> = { distance: distanceBuilder, time: timeBuilder, speed: speedBuilder, compare: compareBuilder };
const MIXED: Record<string, G6Builder> = { order: orderBuilder, eval: evalBuilder, parens: parensBuilder, missing: missingBuilder };
const MULTI: Record<string, G6Builder> = { inner: innerBuilder, twoStep: twoStepBuilder, multi: multiBuilder };

const questions = (build: G6Builder, level: (typeof LEVELS)[number], seed: number, count = 30) => build({ difficultyId: level, count }, seededRandom(seed));
const thousandths = (text: string) => Math.round(scaled(text).n * 10 ** (3 - scaled(text).s));
/** A number written as a whole, a decimal, `n/d` or `w n/d`, in thousandths, without the app's own parser. */
function valueOfText(text: string): number {
  const mixed = /^(\d+) (\d+)\/(\d+)$/.exec(text);
  if (mixed) return ((Number(mixed[1]) * Number(mixed[3]) + Number(mixed[2])) * 1000) / Number(mixed[3]);
  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  if (fraction) return (Number(fraction[1]) * 1000) / Number(fraction[2]);
  return thousandths(text);
}

describe('Grade 6 motion, numbers and word problems: every generated question is sound', () => {
  it('has one right answer, an explanation and keys in its own namespace', () => {
    expectSound(MOTION, 'grade6MotionNumbers.motion');
    expectSound(MIXED, 'grade6MotionNumbers.mixed');
    expectSound(MULTI, 'grade6MotionNumbers.multi');
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries({ ...MOTION, ...MIXED, ...MULTI })) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(3);
    }
  });
});

describe('Grade 6 motion: answers match an independent calculation', () => {
  it('distance = speed x time', () => {
    for (const level of LEVELS) eachSpec((random) => generateDistance(level, random), assertSoundDistance);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(distanceBuilder, level, seed)) {
          const [, v, h, m] = question.prompt.split(' ').map(Number);
          // km = v * (h + m/60), by exact cross-multiplication in minutes
          expect(thousandths(question.answer) * 60, question.prompt).toBe(v * (h * 60 + m) * 1000);
          const params = question.payload!.promptParams as Record<string, string | number>;
          if (level === 'hard') expect([params.h, params.m]).toEqual([h, m]);
          else expect(valueOfText(String(params.t)) * 60).toBe((h * 60 + m) * 1000);
        }
      }
    }
  });

  it('time = distance / speed, in hours or in minutes', () => {
    for (const level of LEVELS) eachSpec((random) => generateTime(level, random), (spec) => assertSoundTime(spec, level));
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(timeBuilder, level, seed)) {
          const [, v, d, unit] = question.prompt.split(' ');
          if (unit === 'min') {
            expect(level).toBe('hard');
            expect(Number(question.answer) * Number(v), question.prompt).toBe(Number(d) * 60);
          } else {
            expect(thousandths(question.answer) * Number(v), question.prompt).toBe(Number(d) * 1000);
          }
        }
      }
    }
  });

  it('speed = distance / time', () => {
    for (const level of LEVELS) eachSpec((random) => generateSpeed(level, random), assertSoundSpeed);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(speedBuilder, level, seed)) {
          const [, d, minutes] = question.prompt.split(' ').map(Number);
          expect(Number(question.answer) * minutes, question.prompt).toBe(d * 60);
          expect(Number.isInteger(Number(question.answer))).toBe(true);
        }
      }
    }
  });

  it('compare: the answer is the rider with the greatest distance per minute, and no two riders tie', () => {
    for (const level of LEVELS) eachSpec((random) => generateCompare(level, random), assertSoundCompare);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(compareBuilder, level, seed)) {
          const riders = question.prompt.split(' ').slice(1).map((pair) => pair.split('/').map(Number));
          expect(riders).toHaveLength(level === 'hard' ? 3 : 2);
          let best = 0;
          riders.forEach(([d, m], i) => {
            if (d * riders[best][1] > riders[best][0] * m) best = i;
          });
          expect(question.answer).toBe(['A', 'B', 'C'][best]);
          expect(question.options).toEqual(['A', 'B', 'C'].slice(0, riders.length));
          for (const [i, [d, m]] of riders.entries()) for (const [j, [d2, m2]] of riders.entries()) if (i !== j) expect(d * m2 === d2 * m).toBe(false);
          if (level === 'basic') expect(new Set(riders.map(([, m]) => m)).size).toBe(1);
        }
      }
    }
  });
});

describe('Grade 6 numbers together: answers match an independent calculation', () => {
  it('order: the right line is increasing, and the other lines are not', () => {
    for (const level of LEVELS) eachSpec((random) => generateOrder(level, random), assertSoundOrder);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(orderBuilder, level, seed)) {
          const increasing = (line: string) => {
            const values = line.split(' < ').map(valueOfText);
            return values.every((value, i) => i === 0 || values[i - 1] < value);
          };
          expect(increasing(question.answer), question.prompt).toBe(true);
          expect(question.options.filter(increasing), question.prompt).toEqual([question.answer]);
          const given = question.prompt.slice('order '.length).split(' , ');
          for (const option of question.options) expect(option.split(' < ').sort(), question.prompt).toEqual([...given].sort());
        }
      }
    }
  });

  it('eval: the exact value of the expression', () => {
    for (const level of LEVELS) eachSpec((random) => generateEval(level, random), assertSoundEval);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(evalBuilder, level, seed)) {
          const tokens = question.prompt.slice('eval '.length).replace(/(\d+) (\d+\/\d+)/g, '$1_$2').split(' ');
          const num = (token: string) => valueOfText(token.replace('_', ' '));
          let value = num(tokens[0]);
          for (let i = 1; i < tokens.length; i += 2) {
            const next = num(tokens[i + 1]);
            if (tokens[i] === '+') value += next;
            else if (tokens[i] === '−') value -= next;
            else {
              expect((value * next) % 1000, question.prompt).toBe(0);
              value = (value * next) / 1000;
            }
          }
          expect(thousandths(question.answer), question.prompt).toBe(value);
          expect(value).toBeGreaterThan(0);
        }
      }
    }
  });

  it('parens: exactly one of the four expressions has the value shown', () => {
    for (const level of LEVELS) eachSpec((random) => generateParens(level, random), assertSoundParens);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(parensBuilder, level, seed)) {
          const value = thousandths(question.payload!.math!);
          const evaluate = (text: string): number | null => {
            // a x b + c style, with brackets: evaluate by a tiny exact parser over thousandths
            let position = 0;
            const tokens = text.replace(/\(/g, ' ( ').replace(/\)/g, ' ) ').trim().split(/\s+/);
            const expression = (): number => {
              let sum = term();
              while (tokens[position] === '+') {
                position += 1;
                sum += term();
              }
              return sum;
            };
            const term = (): number => {
              let product = factor();
              while (tokens[position] === '×') {
                position += 1;
                const next = factor();
                if ((product * next) % 1000 !== 0) throw new Error('inexact');
                product = (product * next) / 1000;
              }
              return product;
            };
            const factor = (): number => {
              const token = tokens[position];
              position += 1;
              if (token === '(') {
                const inner = expression();
                position += 1;
                return inner;
              }
              return valueOfText(token);
            };
            return expression();
          };
          expect(evaluate(question.answer), question.prompt).toBe(value);
          expect(question.options.filter((option) => evaluate(option) === value), question.prompt).toEqual([question.answer]);
          expect(question.options).toHaveLength(4);
        }
      }
    }
  });

  it('missing: putting the answer back makes the equation true', () => {
    for (const level of LEVELS) eachSpec((random) => generateMissing(level, random), assertSoundMissing);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(missingBuilder, level, seed)) {
          const math = question.payload!.math!;
          const y = thousandths(question.answer);
          const sub = /^(\S+(?: \S+\/\S+)?) ([+−×÷]) \? = (\S+)$/.exec(math);
          const front = /^\? ÷ (\S+(?: \S+\/\S+)?) = (\S+)$/.exec(math);
          if (front) {
            expect((y * 1000) % valueOfText(front[1]), math).toBe(0);
            expect((y * 1000) / valueOfText(front[1]), math).toBe(valueOfText(front[2]));
          } else {
            const [, x, op, z] = sub!;
            const xv = valueOfText(x);
            const zv = valueOfText(z);
            if (op === '+') expect(xv + y, math).toBe(zv);
            else if (op === '−') expect(xv - y, math).toBe(zv);
            else expect((xv * y) / 1000, math).toBe(zv);
            expect(op === '÷').toBe(false);
          }
        }
      }
    }
  });
});

describe('Grade 6 word problems: answers match an independent calculation', () => {
  const KINDS: Kind[] = ['ribbon', 'screws', 'trail', 'screws2', 'ribbon2'];

  it('every problem is solved exactly, with positive results and a payment that covers the price', () => {
    for (const kind of KINDS) {
      for (const level of LEVELS) {
        eachSpec((random) => generateProblem(kind, level, random), (problem) => {
          assertSoundProblem(problem);
          expect(problem.kind).toBe(kind);
          expect(problem.solved.steps.every((step) => Number.isInteger(step) && step > 0)).toBe(true);
          expect(solve(kind, problem.raw)).toEqual(problem.solved);
        }, 200);
      }
    }
  });

  it('final answers: recomputed from the numbers in the question', () => {
    for (const build of [twoStepBuilder, multiBuilder]) {
      for (const level of LEVELS) {
        for (const seed of SEEDS) {
          for (const question of questions(build, level, seed)) {
            const [kind, json] = [question.prompt.split(' ')[0], question.prompt.slice(question.prompt.indexOf(' ') + 1)];
            const r = JSON.parse(json) as Record<string, number>;
            let expected: number;
            if (kind === 'ribbon') expected = r.b * 1000 - r.n * r.p;
            else if (kind === 'screws') expected = (r.t - (r.t * r.a) / r.d) * 1000;
            else if (kind === 'screws2') {
              const left1 = r.t - (r.t * r.a) / r.d;
              expected = (left1 - (left1 * r.c) / r.e) * 1000;
            } else if (kind === 'trail') expected = r.v1 * r.t1 + r.v2 * r.t2;
            else expected = r.b * 1000 - (r.n1 * r.p1 + r.n2 * r.p2);
            expect(thousandths(question.answer), question.prompt).toBe(expected);
            expect(['ribbon', 'screws']).toContain(build === twoStepBuilder ? kind : 'ribbon');
          }
        }
      }
    }
  });

  it('in-between questions: the quantity named in the question, never the final answer', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(innerBuilder, level, seed)) {
          const [, kind, ...rest] = question.prompt.split(' ');
          const r = JSON.parse(rest.join(' ')) as Record<string, number>;
          let inner: number;
          let final: number;
          if (kind === 'ribbon') {
            inner = r.n * r.p;
            final = r.b * 1000 - inner;
          } else if (kind === 'screws') {
            inner = (r.t * r.a * 1000) / r.d;
            final = r.t * 1000 - inner;
          } else if (kind === 'screws2') {
            inner = (r.t - (r.t * r.a) / r.d) * 1000;
            final = inner - (inner * r.c) / r.e;
          } else {
            inner = r.n1 * r.p1 + r.n2 * r.p2;
            final = r.b * 1000 - inner;
          }
          expect(thousandths(question.answer), question.prompt).toBe(inner);
          expect(inner).not.toBe(final);
          expect(question.payload!.response).toBe('choice');
        }
      }
    }
  });
});

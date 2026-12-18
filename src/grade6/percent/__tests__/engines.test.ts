import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G5Payload } from '../../../grade5/decimals/types';
import { parseDecimal, UNITS } from '../../../grade5/decimals/dec';
import type { G6Builder, G6Difficulty } from '../common';
import {
  assertSoundCompute,
  assertSoundPicture,
  assertSoundShortcut,
  assertSoundStory as assertOfStory,
  assertSoundTable,
  computeBuilder,
  generateCompute,
  generatePicture,
  generateShortcut,
  generateStory as generateOfStory,
  generateTable,
  pictureBuilder,
  shortcutBuilder,
  storyBuilder as ofStoryBuilder,
  tableAnswer,
  tableBuilder,
} from '../ofQuantity';
import {
  assertSoundCompare as assertWpCompare,
  assertSoundConvert,
  assertSoundPart,
  assertSoundStory as assertWpStory,
  compareAnswer,
  compareBuilder as wpCompareBuilder,
  convertBuilder,
  fractionOptions,
  generateCompare as generateWpCompare,
  generateConvert,
  generatePart,
  generateStory as generateWpStory,
  partBuilder,
  percentOf,
  storyBuilder as wpStoryBuilder,
} from '../whatPercent';
import {
  afterUnits,
  assertSoundBefore,
  assertSoundCompare as assertPpCompare,
  assertSoundFinal,
  assertSoundPrice,
  beforeBuilder,
  bestOffer,
  changeUnits,
  compareBuilder as ppCompareBuilder,
  discountBuilder,
  finalBuilder,
  finalUnits,
  generateBefore,
  generateCompare as generatePpCompare,
  generateDiscount,
  generateFinal,
  generateIncrease,
  increaseBuilder,
} from '../problems';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89];

const BUILDERS: Record<string, G6Builder> = {
  pcPicture: pictureBuilder,
  pcCompute: computeBuilder,
  pcShortcut: shortcutBuilder,
  pcTable: tableBuilder,
  pcStory: ofStoryBuilder,
  wpPart: partBuilder,
  wpFraction: convertBuilder,
  wpCompare: wpCompareBuilder,
  wpStory: wpStoryBuilder,
  ppDiscount: discountBuilder,
  ppIncrease: increaseBuilder,
  ppFinal: finalBuilder,
  ppBefore: beforeBuilder,
  ppCompare: ppCompareBuilder,
};

function eachQuestion(check: (question: TrainingQuestion<G5Payload>, label: string, level: G6Difficulty, name: string) => void, only?: string) {
  for (const [name, build] of Object.entries(BUILDERS)) {
    if (only && name !== only) continue;
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of build({ difficultyId: level, count: 20 }, seededRandom(seed))) check(question, `${name}/${level}/${seed}/${question.prompt}`, level, name);
      }
    }
  }
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 500) {
  const random = seededRandom(7);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

/** The number a typed answer or an option stands for ("35%", "4.34"), in thousandths; null for fractions and expressions. */
const unitsOf = (text: string): number | null => (/^[\d.]+%?$/.test(text) ? parseDecimal(text) : null);

/** Value of "n/d" or "w n/d" as [numerator, denominator]. */
function fractionOf(text: string): [number, number] | null {
  const mixed = /^(\d+) (\d+)\/(\d+)$/.exec(text);
  if (mixed) return [Number(mixed[1]) * Number(mixed[3]) + Number(mixed[2]), Number(mixed[3])];
  const plain = /^(\d+)\/(\d+)$/.exec(text);
  if (plain) return [Number(plain[1]), Number(plain[2])];
  return /^\d+$/.test(text) ? [Number(text), 1] : null;
}

/** Evaluates calculations like "80 ÷ 4 × 3 + 80 ÷ 20" with exact rationals; returns thousandths-free value as n/d pair reduced to a number. */
function evaluateCalc(text: string): number {
  return text.split(' + ').reduce((sum, term) => {
    const [n, d, a] = /^(\d+) ÷ (\d+)(?: × (\d+))?$/.exec(term)!.slice(1).map((value) => (value === undefined ? 1 : Number(value)));
    return sum + (n * a) / d;
  }, 0);
}

describe('Grade 6 percent: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer that is graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      expect(payload.explainKey.startsWith('grade6Percent.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6Percent.'), label).toBe(true);
      if (payload.response === 'choice') {
        expect(question.options.length, label).toBeGreaterThanOrEqual(2);
        // numbers and percents: exactly one option has the answer's value
        const answer = unitsOf(question.answer);
        if (answer !== null) {
          expect(question.options.filter((option) => unitsOf(option) === answer), label).toEqual([question.answer]);
        }
        const answerFraction = fractionOf(question.answer);
        if (answerFraction && question.answer.includes('/')) {
          const same = question.options.filter((option) => {
            const f = fractionOf(option);
            return f !== null && f[0] * answerFraction[1] === answerFraction[0] * f[1];
          });
          expect(same, label).toEqual([question.answer]);
        }
      } else {
        expect(typeof question.grade, label).toBe('function');
        expect(question.grade!(question.answer), label).toBe(true);
        const value = unitsOf(question.answer)!;
        expect(value, label).not.toBeNull();
        // a different value is wrong, however it is written
        expect(question.grade!(String((value + UNITS) / UNITS)), label).toBe(false);
        expect(question.grade!(String((value + 10) / UNITS)), label).toBe(false);
        if (payload.entryUnit === '%') expect(question.grade!(`${value / UNITS}%`), label).toBe(true);
        // an exact decimal is read as the same value with a trailing zero or a comma
        if (/\.\d{1,2}$/.test(question.answer)) expect(question.grade!(`${question.answer}0`.replace('%', '')), label).toBe(true);
      }
    });
  });

  it('never shows the answer in the question text', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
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

  it('the typed levels ask for a typed answer and the basic level offers choices', () => {
    for (const name of ['pcPicture', 'pcCompute', 'pcTable', 'pcStory', 'wpPart', 'ppDiscount', 'ppIncrease', 'ppFinal', 'ppBefore']) {
      eachQuestion((question, label, level) => {
        expect(question.payload!.response, label).toBe(level === 'basic' ? 'choice' : 'entry');
      }, name);
    }
  });
});

describe('Grade 6 percent: a percent of a quantity matches an independent calculation', () => {
  it('specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generatePicture(level, random), (spec) => {
        assertSoundPicture(spec);
        if (level === 'basic') expect(spec.kind).toBe('bar');
        if (level === 'hard') expect(spec.p).toBeGreaterThan(100);
      });
      eachSpec((random) => generateCompute(level, random), assertSoundCompute);
      eachSpec((random) => generateShortcut(level, random), assertSoundShortcut);
      eachSpec((random) => generateTable(level, random), assertSoundTable);
      eachSpec((random) => generateOfStory(level, random), assertOfStory);
    }
  });

  it('picture: the drawing is made from the same numbers as the answer', () => {
    eachQuestion((question, label, level) => {
      const [, p, n] = /^picture (\d+) (\d+)$/.exec(question.prompt)!.map(Number);
      expect(unitsOf(question.answer), label).toBe((p * n * UNITS) / 100);
      const visual = question.payload!.visual;
      if (visual.kind === 'bar') expect(visual.percent, label).toBe(p);
      else if (visual.kind === 'grid') expect(visual.whole * 100 + visual.shaded, label).toBe(p);
      else throw new Error(`no drawing: ${label}`);
      if (level === 'basic') expect(visual.kind).toBe('bar');
    }, 'pcPicture');
  });

  it('compute: p percent times the quantity', () => {
    eachQuestion((question, label, level) => {
      const [, p, n] = /^(\d+)% of ([\d.]+)$/.exec(question.prompt)!;
      expect(unitsOf(question.answer), label).toBe(Math.round(Number(p) * Number(n) * 10));
      expect(question.payload!.promptParams, label).toMatchObject({ p: Number(p), n });
      if (level === 'basic') expect([10, 20, 25, 50]).toContain(Number(p));
      if (level === 'hard') expect(Number(p) > 100 || n.includes('.') || Number(n) > 0).toBe(true);
    }, 'pcCompute');
  });

  it('shortcut: exactly one calculation gives the percent, evaluated independently', () => {
    eachQuestion((question, label) => {
      const [, p, n] = /^shortcut (\d+) (\d+)$/.exec(question.prompt)!.map(Number);
      const right = question.options.filter((option) => Math.abs(evaluateCalc(option) - (p * n) / 100) < 1e-9);
      expect(right, label).toEqual([question.answer]);
      expect(question.options, label).toHaveLength(4);
    }, 'pcShortcut');
  });

  it('table: the amount of the asked percent follows from the known one', () => {
    eachQuestion((question, label) => {
      const [, known, x, p] = /^table (\d+) (\d+) (\d+)$/.exec(question.prompt)!.map(Number);
      expect(unitsOf(question.answer), label).toBe((x * p * UNITS) / known);
      expect(tableAnswer({ known: known as 10, x, p }), label).toBe((x * p * UNITS) / known);
      expect(question.payload!.promptKey.endsWith(`table.${known}`), label).toBe(true);
    }, 'pcTable');
  });

  it('story: the part, or what is left of the whole', () => {
    eachQuestion((question, label, level) => {
      const [, , ask, p, n] = /^story (\w+) (\w+) (\d+) (\d+)$/.exec(question.prompt)!;
      const part = (Number(p) * Number(n)) / 100;
      expect(unitsOf(question.answer), label).toBe((ask === 'part' ? part : Number(n) - part) * UNITS);
      expect(ask, label).toBe(level === 'hard' ? 'left' : 'part');
    }, 'pcStory');
  });
});

describe('Grade 6 percent: which percent matches an independent calculation', () => {
  it('specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generatePart(level, random), (spec) => {
        assertSoundPart(spec);
        if (level === 'hard') expect(spec.a).toBeGreaterThan(spec.b);
        else expect(spec.a).toBeLessThan(spec.b);
      });
      eachSpec((random) => generateConvert(level, random), (spec) => assertSoundConvert(spec, level));
      eachSpec((random) => generateWpCompare(level, random), assertWpCompare);
      eachSpec((random) => generateWpStory(level, random), assertWpStory);
    }
  });

  it('part: a out of b as a percent', () => {
    eachQuestion((question, label) => {
      const [, a, b] = /^part (\d+) (\d+)$/.exec(question.prompt)!.map(Number);
      expect(parseDecimal(question.answer), label).toBe(((a * 100) / b) * UNITS);
      expect(percentOf(a, b), label).toBe((a * 100) / b);
    }, 'wpPart');
  });

  it('fraction, decimal and percent: the conversion is exact and the options differ in value', () => {
    eachQuestion((question, label) => {
      const [kind, rest] = [question.prompt.split(' ')[0], question.prompt.split(' ').slice(1).join(' ')];
      if (kind === 'fracToPct') {
        const f = fractionOf(rest)!;
        expect(parseDecimal(question.answer), label).toBe(((f[0] * 100) / f[1]) * UNITS);
      } else if (kind === 'pctToFrac') {
        const p = Number(rest);
        const f = fractionOf(question.answer)!;
        expect(f[0] * 100, label).toBe(p * f[1]);
        for (const option of question.options.filter((o) => o !== question.answer)) {
          const g = fractionOf(option)!;
          expect(g[0] * 100 === p * g[1], `${label} ${option}`).toBe(false);
        }
      } else if (kind === 'decToPct') {
        expect(parseDecimal(question.answer), label).toBe(Math.round(Number(rest) * 100) * UNITS);
      } else if (kind === 'pctToDec') {
        expect(parseDecimal(question.answer), label).toBe(Number(rest) * 10);
      } else {
        throw new Error(`unknown kind ${label}`);
      }
    }, 'wpFraction');
  });

  it('fraction options are simplest-form fractions that differ from the answer', () => {
    for (let p = 1; p < 300; p += 1) {
      if (p % 100 === 0) continue;
      const { answer, wrong } = fractionOptions(p);
      const f = fractionOf(answer)!;
      expect(f[0] * 100).toBe(p * f[1]);
      expect(wrong).toHaveLength(3);
      expect(new Set([answer, ...wrong]).size).toBe(4);
    }
  });

  it('above 100% only at the hard level, below 100% otherwise', () => {
    eachQuestion((question, label, level) => {
      const value = parseDecimal(question.answer);
      if (question.prompt.startsWith('pctToFrac') || question.prompt.startsWith('pctToDec')) return;
      expect(value! > 100 * UNITS, label).toBe(level === 'hard');
    }, 'wpFraction');
  });

  it('compare: the greatest (or smallest) number, with distinct values', () => {
    eachQuestion((question, label, level) => {
      const [, ask, ...texts] = question.prompt.split(' ');
      const value = (text: string): number => (text.endsWith('%') ? parseFloat(text) / 100 : text.includes('/') ? fractionOf(text)![0] / fractionOf(text)![1] : Number(text));
      const values = texts.map(value);
      expect(new Set(values.map((v) => v.toFixed(9))).size, label).toBe(values.length);
      expect(texts.length, label).toBe(level === 'basic' ? 2 : level === 'intermediate' ? 3 : 4);
      expect([...question.options].sort(), label).toEqual([...texts].sort());
      const expected = ask === 'greatest' ? Math.max(...values) : Math.min(...values);
      expect(value(question.answer), label).toBeCloseTo(expected, 9);
    }, 'wpCompare');
    for (const level of LEVELS) {
      eachSpec((random) => generateWpCompare(level, random), (spec) => expect(spec.values).toContain(compareAnswer(spec)));
    }
  });

  it('story: the percent of the whole, or the percent that is left', () => {
    eachQuestion((question, label, level) => {
      const [, , ask, a, b] = /^story (\w+) (\w+) (\d+) (\d+)$/.exec(question.prompt)!;
      const part = (Number(a) * 100) / Number(b);
      expect(parseDecimal(question.answer), label).toBe((ask === 'part' ? part : 100 - part) * UNITS);
      expect(ask, label).toBe(level === 'hard' ? 'rest' : 'part');
    }, 'wpStory');
  });
});

describe('Grade 6 percent: price problems match an independent calculation', () => {
  it('specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateDiscount(level, random), assertSoundPrice);
      eachSpec((random) => generateIncrease(level, random), assertSoundPrice);
      eachSpec((random) => generateFinal(level, random), assertSoundFinal);
      eachSpec((random) => generateBefore(level, random), assertSoundBefore);
      eachSpec((random) => generatePpCompare(level, random), assertPpCompare);
    }
  });

  it('prices are round at basic, shekels at intermediate and have agorot at hard', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateDiscount(level, random), (spec) => {
        if (level === 'basic') expect(spec.n % (20 * UNITS)).toBe(0);
        if (level === 'intermediate') expect(spec.n % UNITS).toBe(0);
      });
    }
    let withAgorot = 0;
    eachSpec((random) => generateDiscount('hard', random), (spec) => {
      if (spec.n % UNITS !== 0) withAgorot += 1;
    });
    expect(withAgorot).toBeGreaterThan(400);
  });

  it('discount: p percent of the price, in shekels', () => {
    eachQuestion((question, label) => {
      const [, , n, p] = question.prompt.split(' ');
      expect(parseDecimal(question.answer), label).toBe((Number(p) * Math.round(Number(n) * UNITS)) / 100);
      expect(question.payload!.entryUnit ?? '₪', label).toBe('₪');
    }, 'ppDiscount');
  });

  it('increase: the price plus p percent of it', () => {
    eachQuestion((question, label) => {
      const [, , n, p] = question.prompt.split(' ');
      const nUnits = Math.round(Number(n) * UNITS);
      expect(parseDecimal(question.answer), label).toBe(nUnits + (Number(p) * nUnits) / 100);
    }, 'ppIncrease');
  });

  it('final: one or two steps, each taken from the price before it', () => {
    eachQuestion((question, label, level) => {
      const [, kind, , n, p, q] = question.prompt.split(' ');
      const price = Number(n) * 100; // agorot
      const step = (value: number, percent: number) => (value * (100 + percent)) / 100;
      const expected =
        kind === 'discount' ? step(price, -Number(p)) : kind === 'increase' ? step(price, Number(p)) : kind === 'twoDiscounts' ? step(step(price, -Number(p)), -Number(q)) : step(step(price, Number(p)), -Number(q));
      expect(parseDecimal(question.answer), label).toBe(Math.round(expected) * 10);
      expect(['discount', 'increase', 'twoDiscounts', 'upThenDown'], label).toContain(kind);
      if (level === 'basic') expect(kind, label).toBe('discount');
      if (level === 'hard') expect(['twoDiscounts', 'upThenDown'], label).toContain(kind);
    }, 'ppFinal');
    eachSpec((random) => generateFinal('hard', random), (spec) => {
      const result = finalUnits(spec)!;
      expect(result).toBeGreaterThan(0);
      if (spec.kind === 'twoDiscounts') expect(result).not.toBe(changeUnits(spec.n, -(spec.p + spec.q)));
    });
  });

  it('before: applying the change to the answer gives the price shown', () => {
    eachQuestion((question, label) => {
      const [, kind, , m, p] = question.prompt.split(' ');
      const answer = parseDecimal(question.answer)!;
      const sign = kind === 'afterDiscount' ? -1 : 1;
      const after = (answer * (100 + sign * Number(p))) / 100;
      expect(after, label).toBe(Math.round(Number(m) * UNITS));
    }, 'ppBefore');
    eachSpec((random) => generateBefore('hard', random), (spec) => expect(afterUnits(spec)).not.toBeNull());
  });

  it('compare: the offer that saves the most, or costs the least in the end', () => {
    eachQuestion((question, label, level) => {
      const [, ask, ...rest] = question.prompt.split(' ');
      const offers = rest.join(' ').split(' | ').map((text) => {
        const [, n, p] = /^(\d+) − (\d+)%$/.exec(text)!.map(Number);
        return { text, n, p };
      });
      const value = (offer: { n: number; p: number }) => (ask === 'save' ? (offer.p * offer.n) / 100 : offer.n - (offer.p * offer.n) / 100);
      const best = offers.reduce((a, b) => (ask === 'save' ? (value(b) > value(a) ? b : a) : value(b) < value(a) ? b : a));
      expect(question.answer, label).toBe(best.text);
      expect(new Set(offers.map(value)).size, label).toBe(offers.length);
      expect(question.options.length, label).toBe(level === 'basic' ? 2 : 3);
      expect(ask, label).toBe(level === 'hard' ? 'final' : 'save');
    }, 'ppCompare');
    for (const level of LEVELS) {
      eachSpec((random) => generatePpCompare(level, random), (spec) => expect(spec.offers).toContain(bestOffer(spec)));
    }
  });

  it('the percent does not always decide the best offer', () => {
    let notTheBiggest = 0;
    let biggest = 0;
    eachSpec((random) => generatePpCompare('intermediate', random), (spec) => {
      const best = bestOffer(spec);
      if (best.p === Math.max(...spec.offers.map((offer) => offer.p))) biggest += 1;
      else notTheBiggest += 1;
    });
    expect(notTheBiggest).toBeGreaterThan(100);
    expect(biggest).toBeGreaterThan(50);
  });
});

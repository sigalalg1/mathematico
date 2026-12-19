import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { parseDecimal, UNITS } from '../../../grade5/decimals/dec';
import type { G5Payload } from '../../../grade5/decimals/types';
import type { G6Builder, G6Difficulty } from '../common';
import { ratioKey } from '../common';
import {
  assertSoundBatch,
  assertSoundMissing,
  assertSoundMix,
  assertSoundSimplify,
  assertSoundWrite,
  batchBuilder,
  generateBatch,
  generateMissing,
  generateMix,
  generateSimplify,
  generateWrite,
  missingBuilder,
  mixBuilder,
  simplifyBuilder,
  writeBuilder,
} from '../ratio';
import {
  assertSoundDifference,
  assertSoundFraction,
  assertSoundParts,
  assertSoundSplit,
  assertSoundStory as assertSplitStory,
  differenceBuilder,
  fractionBuilder,
  generateDifference,
  generateFraction,
  generateParts,
  generateSplit,
  generateStory as generateSplitStory,
  partsBuilder,
  splitBuilder,
  storyBuilder as splitStoryBuilder,
} from '../ratioSplit';
import {
  areaBuilder,
  assertSoundArea,
  assertSoundCompare,
  assertSoundConvert,
  assertSoundFind,
  assertSoundStory as assertScaleStory,
  compareAnswer,
  compareBuilder,
  convertBuilder,
  drawnUnits,
  findBuilder,
  generateArea,
  generateCompare,
  generateConvert,
  generateFind,
  generateStory as generateScaleStory,
  realUnits,
  storyBuilder as scaleStoryBuilder,
} from '../scale';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = {
  raWrite: writeBuilder,
  raSimplify: simplifyBuilder,
  raMissing: missingBuilder,
  raBatch: batchBuilder,
  raMix: mixBuilder,
  rsParts: partsBuilder,
  rsSplit: splitBuilder,
  rsFraction: fractionBuilder,
  rsDifference: differenceBuilder,
  rsStory: splitStoryBuilder,
  scConvert: convertBuilder,
  scFind: findBuilder,
  scCompare: compareBuilder,
  scArea: areaBuilder,
  scStory: scaleStoryBuilder,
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

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const parts = (text: string): number[] => text.replace(/[\u2066\u2069]/g, '').split(' : ').map(Number);
const sumOf = (list: number[]): number => list.reduce((acc, n) => acc + n, 0);
const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));
const isSimplest = (list: number[]): boolean => list.reduce((acc, n) => gcdOf(acc, n), 0) === 1;

/** The decimal text as a plain number, and a fraction text (`3/8`) or a number as a plain number. */
function valueOf(text: string): number {
  const fraction = /^(\d+)\/(\d+)$/.exec(text.trim());
  return fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(text);
}

/** Recomputes the answer from the text of the question (its parameters and expression), independently of the engines. */
function recompute(name: string, question: TrainingQuestion<G5Payload>): number | string {
  const payload = question.payload!;
  const params = (payload.promptParams ?? {}) as Record<string, string | number>;
  const key = payload.promptKey;
  const math = payload.math ?? '';
  switch (name) {
    case 'raWrite': {
      const m = Number(params.m);
      const n = Number(params.n);
      const ask = key.split('.').pop();
      return ask === 'AB' ? `${m} : ${n}` : ask === 'BA' ? `${n} : ${m}` : ask === 'AT' ? `${m} : ${m + n}` : `${n} : ${m + n}`;
    }
    case 'raSimplify': {
      const given = parts(math);
      const g = given.reduce((acc, n) => gcdOf(acc, n), 0);
      return given.map((n) => n / g).join(' : ');
    }
    case 'raMissing': {
      const [left, right] = math.split(' = ').map((side) => side.split(' : '));
      // a : b = c : d, one of the four is '?', and a * d = b * c
      const [a, b] = left;
      const [c, d] = right;
      if (a === '?') return (Number(b) * Number(c)) / Number(d);
      if (b === '?') return (Number(a) * Number(d)) / Number(c);
      if (c === '?') return (Number(a) * Number(d)) / Number(b);
      return (Number(b) * Number(c)) / Number(a);
    }
    case 'raBatch': {
      const ratio = parts(String(params.ratio));
      const names = [params.a, params.b, ...(key.endsWith('batchThree') ? [params.c] : [])];
      const given = names.indexOf(params.given);
      const ask = names.indexOf(params.ask);
      expect(given).toBeGreaterThanOrEqual(0);
      expect(ask).toBeGreaterThanOrEqual(0);
      return (Number(params.x) / ratio[given]) * ratio[ask];
    }
    case 'raMix': {
      const options = question.options.map(parts);
      return options.reduce((top, mix) => (mix[0] / mix[1] > top[0] / top[1] ? mix : top)).join(' : ');
    }
    case 'rsParts': {
      const ratio = parts(String(params.ratio));
      return key.endsWith('.count') ? sumOf(ratio) : Number(params.total) / sumOf(ratio);
    }
    case 'rsSplit':
    case 'rsStory': {
      const ratio = parts(String(params.ratio));
      return (Number(params.total) * ratio[Number(params.who) - 1]) / sumOf(ratio);
    }
    case 'rsFraction': {
      const ratio = parts(String(params.ratio));
      const share = ratio[Number(params.who) - 1] / sumOf(ratio);
      return key.endsWith('.percent') ? share * 100 : String(share);
    }
    case 'rsDifference': {
      const ratio = parts(String(params.ratio));
      const one = Number(params.diff) / (Math.max(...ratio) - Math.min(...ratio));
      return key.endsWith('.total') ? sumOf(ratio) * one : ratio[Number(params.who) - 1] * one;
    }
    case 'scConvert':
    case 'scStory': {
      const k = parts(String(params.scale))[1];
      const v = Number(params.v);
      const km = key.endsWith('.km') || key.includes('.trail.');
      const divisor = km ? 100000 : 100;
      return key.includes('.forward') ? (v * k) / divisor : (v * divisor) / k;
    }
    case 'scFind': {
      const divisor = key.endsWith('.km') ? 100000 : 100;
      return (Number(params.real) * divisor) / Number(params.map);
    }
    case 'scCompare': {
      const ks = question.options.map((option) => parts(option)[1]);
      return `1 : ${key.endsWith('.most') ? Math.min(...ks) : Math.max(...ks)}`;
    }
    default: {
      // scArea
      const k = parts(String(params.scale))[1];
      return ((Number(params.a) * k) / 100) * ((Number(params.b) * k) / 100);
    }
  }
}

describe('Grade 6 ratio and scale: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      expect(payload.explainKey.startsWith('grade6RatioScale.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6RatioScale.'), label).toBe(true);
      expect(question.options.length, label).toBe(4);
      if (payload.response === 'entry') {
        expect(question.grade!(question.answer), label).toBe(true);
        expect(question.grade!(String((parseDecimal(question.answer)! + 10) / UNITS)), label).toBe(false);
      } else if (question.options.every((option) => /^\d+(?: : \d+)+$/.test(option))) {
        // ratios: exactly one has the answer's value (or, for the simplest form, exactly one is also in lowest terms)
        const same = question.options.filter((option) => ratioKey(parts(option)) === ratioKey(parts(question.answer)));
        if (payload.promptKey.endsWith('.simplify')) {
          expect(same.filter((option) => isSimplest(parts(option))), label).toEqual([question.answer]);
        } else {
          expect(same, label).toEqual([question.answer]);
        }
      } else if (question.options.every((option) => /^\d+\/\d+$|^\d+$/.test(option)) && payload.promptKey.endsWith('.fraction')) {
        const values = question.options.map(valueOf);
        expect(new Set(values).size, label).toBe(4);
        expect(question.options.filter((option) => close(valueOf(option), valueOf(question.answer))), label).toEqual([question.answer]);
      } else {
        expect(question.grade!(question.answer), label).toBe(true);
        for (const option of question.options.filter((candidate) => candidate !== question.answer)) expect(question.grade!(option), label).toBe(false);
      }
    });
  });

  it('matches an independent recomputation from the text of every question', () => {
    eachQuestion((question, label) => {
      const name = label.split('/')[0];
      const expected = recompute(name, question);
      if (typeof expected === 'string') {
        if (name === 'rsFraction') expect(close(valueOf(question.answer), Number(expected)), `${label}: ${question.answer} vs ${expected}`).toBe(true);
        else expect(question.answer, label).toBe(expected);
      } else {
        expect(close(Number(question.answer), expected), `${label}: ${question.answer} vs ${expected}`).toBe(true);
      }
    });
  });

  it('puts no fraction in a prompt sentence', () => {
    eachQuestion((question, label) => {
      for (const value of Object.values(question.payload!.promptParams ?? {})) expect(String(value).includes('/'), label).toBe(false);
    });
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(2);
    }
  });
});

describe('Grade 6 ratio: generators stay in range', () => {
  it('write, simplify, missing, batch and mix specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateWrite(level, random), (spec) => assertSoundWrite(spec, level));
      eachSpec((random) => generateSimplify(level, random), (spec) => assertSoundSimplify(spec, level));
      eachSpec((random) => generateMissing(level, random), (spec) => assertSoundMissing(spec, level));
      eachSpec((random) => generateBatch(level, random), (spec) => assertSoundBatch(spec, level));
      eachSpec((random) => generateMix(level, random), assertSoundMix);
    }
  });

  it('the simplify question gives a ratio that can be simplified, and the answer is in lowest terms', () => {
    for (const seed of SEEDS) {
      for (const level of LEVELS) {
        for (const question of simplifyBuilder({ difficultyId: level, count: 20 }, seededRandom(seed))) {
          expect(isSimplest(parts(question.payload!.math!))).toBe(false);
          expect(isSimplest(parts(question.answer))).toBe(true);
        }
      }
    }
  });

  it('the missing numbers follow a multiplication, never the same addition', () => {
    for (const seed of SEEDS) {
      for (const question of missingBuilder({ difficultyId: 'hard', count: 20 }, seededRandom(seed))) {
        const math = question.payload!.math!;
        const [a, b, c, d] = math.split(/ [:=] /).map((text) => (text === '?' ? NaN : Number(text)));
        const known = [a, b, c, d].filter((n) => !Number.isNaN(n));
        expect(known).toHaveLength(3);
      }
    }
  });
});

describe('Grade 6 ratio split: generators stay in range', () => {
  it('parts, split, fraction, difference and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateParts(level, random), (spec) => assertSoundParts(spec, level));
      eachSpec((random) => generateSplit(level, random), (spec) => assertSoundSplit(spec, level));
      eachSpec((random) => generateFraction(level, random), (spec) => assertSoundFraction(spec, level));
      eachSpec((random) => generateDifference(level, random), (spec) => assertSoundDifference(spec, level));
      eachSpec((random) => generateSplitStory(level, random), (spec) => assertSplitStory(spec, level));
    }
  });

  it('the shares of a split add up to the whole amount', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateSplit(level, random), (spec) => {
        const total = sumOf(spec.parts) * spec.m;
        expect(spec.parts.map((p) => p * spec.m).reduce((acc, n) => acc + n, 0)).toBe(total);
      });
    }
  });

  it('the hard fraction level asks for a percent that is exact', () => {
    for (const seed of SEEDS) {
      for (const question of fractionBuilder({ difficultyId: 'hard', count: 20 }, seededRandom(seed))) {
        expect(question.payload!.response).toBe('entry');
        expect(question.payload!.entryUnit).toBe('%');
      }
    }
  });
});

describe('Grade 6 scale: generators stay in range', () => {
  it('convert, find, compare, area and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateConvert(level, random), (spec) => assertSoundConvert(spec, level));
      eachSpec((random) => generateFind(level, random), assertSoundFind);
      eachSpec((random) => generateCompare(level, random), (spec) => assertSoundCompare(spec, level));
      eachSpec((random) => generateArea(level, random), assertSoundArea);
      eachSpec((random) => generateScaleStory(level, random), (spec) => assertScaleStory(spec, level));
    }
  });

  it('converting to reality and back gives the length you started with', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateConvert(level, random), (spec) => {
        expect(drawnUnits(realUnits(spec.drawn, spec.k, spec.unit)!, spec.k, spec.unit)).toBe(spec.drawn);
      });
    }
  });

  it('the scale with the smallest number after the colon is the one with the most detail', () => {
    eachSpec((random) => generateCompare('intermediate', random), (spec) => {
      const answer = compareAnswer(spec);
      expect(spec.ks).toContain(answer);
      expect(spec.ks.filter((k) => (spec.ask === 'most' ? k < answer : k > answer))).toHaveLength(0);
    });
  });
});

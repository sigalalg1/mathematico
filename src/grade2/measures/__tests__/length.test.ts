import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import {
  BAR_ITEMS,
  LENGTH_BUILDERS,
  UNIT_ITEMS,
  compareAnswer,
  distinctLengths,
  estimateDistractors,
  formatMeasure,
  generateAddSubSpec,
  generateCompareSpec,
  generateRulerSpec,
  parseMeasure,
} from '../length';
import type { G2Difficulty } from '../types';

const LEVELS: G2Difficulty[] = ['basic', 'intermediate', 'hard'];
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

describe('distinctLengths', () => {
  it('returns distinct lengths that respect the gap and the range', () => {
    const random = seededRandom(1);
    for (let i = 0; i < 200; i += 1) {
      const lengths = distinctLengths(random, 3, 3, 16, 2);
      expect(lengths).toHaveLength(3);
      for (const a of lengths) {
        expect(a).toBeGreaterThanOrEqual(3);
        expect(a).toBeLessThanOrEqual(16);
      }
      for (let x = 0; x < 3; x += 1) for (let y = x + 1; y < 3; y += 1) expect(Math.abs(lengths[x] - lengths[y])).toBeGreaterThanOrEqual(2);
    }
  });
  it('fails loudly when the request cannot be met', () => {
    expect(() => distinctLengths(seededRandom(1), 5, 1, 5, 3)).toThrow();
  });
});

describe('compare lengths', () => {
  it('keeps every level inside its range with exactly one longest and one shortest bar', () => {
    const random = seededRandom(7);
    for (const level of LEVELS) {
      for (let i = 0; i < 150; i += 1) {
        const spec = generateCompareSpec(level, random);
        expect(spec.bars).toHaveLength(level === 'intermediate' ? 3 : 2);
        expect(new Set(spec.bars.map((bar) => bar.length)).size).toBe(spec.bars.length);
        expect(new Set(spec.bars.map((bar) => bar.key)).size).toBe(spec.bars.length);
        for (const bar of spec.bars) {
          expect(BAR_ITEMS).toContain(bar.key);
          expect(bar.length).toBeGreaterThanOrEqual(3);
          expect(bar.length).toBeLessThanOrEqual(16);
        }
        expect(spec.ask === 'difference').toBe(level === 'hard');
      }
    }
  });

  it('works the answer out of the drawn bars', () => {
    const spec = { bars: [{ key: 'ribbon', length: 5 }, { key: 'rope', length: 12 }], ask: 'longest' as const, longerKey: 'rope', shorterKey: 'ribbon' };
    expect(compareAnswer(spec)).toBe('rope');
    expect(compareAnswer({ ...spec, ask: 'shortest' })).toBe('ribbon');
    expect(compareAnswer({ ...spec, ask: 'difference' })).toBe('7');
  });

  it('builds questions whose drawn bars agree with the answer and the options', () => {
    const random = seededRandom(11);
    for (const level of LEVELS) {
      for (const q of LENGTH_BUILDERS.grade2LengthCompare({ difficultyId: level, count: 40 }, random)) {
        const payload = q.payload!;
        if (payload.visual.kind !== 'bars') throw new Error('bars expected');
        const lengths = payload.visual.bars.map((bar) => bar.length);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        if (payload.promptKey.endsWith('differencePrompt')) {
          expect(payload.visual.cells).toBe(true);
          expect(Number(q.answer)).toBe(Math.max(...lengths) - Math.min(...lengths));
          expect(q.options).toHaveLength(4);
        } else {
          const target = payload.promptKey.includes('longest') ? Math.max(...lengths) : Math.min(...lengths);
          expect(payload.visual.bars.find((bar) => bar.length === target)!.key).toBe(q.answer);
        }
        expect(q.grade ? q.grade(q.answer) : true).toBe(true);
      }
    }
  });
});

describe('ruler', () => {
  it('starts at 0 and keeps the object inside the ruler', () => {
    const random = seededRandom(3);
    const seen = new Set<number>();
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i += 1) {
        const spec = generateRulerSpec(level, random);
        expect(spec.length).toBeGreaterThanOrEqual(2);
        expect(spec.length).toBeLessThanOrEqual(spec.max);
        seen.add(spec.length);
      }
    }
    expect(Math.max(...seen)).toBe(24);
    expect(Math.min(...seen)).toBe(2);
  });

  it('draws the object and answers from the same length, with the typed answer on hard', () => {
    const random = seededRandom(5);
    for (const level of LEVELS) {
      for (const q of LENGTH_BUILDERS.grade2LengthRuler({ difficultyId: level, count: 30 }, random)) {
        const { visual, response } = q.payload!;
        if (visual.kind !== 'ruler') throw new Error('ruler expected');
        expect(String(visual.length)).toBe(q.answer);
        expect(response).toBe(level === 'hard' ? 'entry' : 'choice');
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        expect(q.grade!(q.answer)).toBe(true);
        expect(q.grade!(` 0${q.answer} `)).toBe(true);
        expect(q.grade!(String(visual.length + 1))).toBe(false);
        expect(q.grade!('abc')).toBe(false);
      }
    }
  });
});

describe('unit and estimate', () => {
  it('parses and formats measures', () => {
    expect(formatMeasure(15, 'cm')).toBe('15:cm');
    expect(parseMeasure('2:m')).toEqual({ value: 2, unit: 'm' });
    expect(parseMeasure('2 m')).toBeNull();
    expect(parseMeasure('x:cm')).toBeNull();
  });

  it('never offers a wrong size equal to the right one', () => {
    for (const item of UNIT_ITEMS) {
      const wrong = estimateDistractors(item);
      expect(new Set(wrong).size).toBe(3);
      expect(wrong).not.toContain(formatMeasure(item.typical, item.unit));
    }
  });

  it('asks the right kinds per level and always has the answer among the options', () => {
    const random = seededRandom(21);
    const kinds = (level: G2Difficulty) => new Set(LENGTH_BUILDERS.grade2LengthUnit({ difficultyId: level, count: 80 }, random).map((q) => q.payload!.promptKey.split('.').pop()));
    expect(kinds('basic')).toEqual(new Set(['unitPrompt']));
    expect(kinds('intermediate')).toEqual(new Set(['unitPrompt', 'estimatePrompt']));
    expect(kinds('hard')).toEqual(new Set(['unitPrompt', 'estimatePrompt', 'convertPrompt']));
    for (const level of LEVELS) {
      for (const q of LENGTH_BUILDERS.grade2LengthUnit({ difficultyId: level, count: 60 }, random)) {
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.grade ? q.grade(q.answer) : q.answer === q.answer).toBe(true);
      }
    }
  });

  it('answers the metre to centimetre conversion', () => {
    const random = seededRandom(2);
    const convert = LENGTH_BUILDERS.grade2LengthUnit({ difficultyId: 'hard', count: 120 }, random).filter((q) => q.payload!.promptKey.endsWith('convertPrompt'));
    expect(convert.length).toBeGreaterThan(3);
    for (const q of convert) {
      expect(Number(q.answer)).toBe(Number(q.payload!.promptParams!.n) * 100);
      expect(q.grade!(String(Number(q.answer) / 10))).toBe(false);
    }
  });
});

describe('add and subtract lengths', () => {
  it('respects the totals and never makes a negative or zero length', () => {
    const random = seededRandom(9);
    const limits = { basic: 20, intermediate: 50, hard: 100 };
    for (const level of LEVELS) {
      for (let i = 0; i < 400; i += 1) {
        const spec = generateAddSubSpec(level, random);
        const limit = spec.unit === 'm' ? 20 : limits[level];
        expect(spec.answer).toBeGreaterThanOrEqual(1);
        if (spec.kind === 'together') {
          expect(spec.a + spec.b).toBe(spec.answer);
          expect(spec.answer).toBeLessThanOrEqual(limit);
        } else if (spec.kind === 'missing') {
          expect(spec.a + spec.answer).toBe(spec.b);
          expect(spec.b).toBeLessThanOrEqual(limit);
        } else {
          expect(spec.a - spec.b).toBe(spec.answer);
          expect(spec.b).toBeGreaterThanOrEqual(1);
          expect(spec.a).toBeLessThanOrEqual(limit);
        }
        if (level !== 'hard') expect(spec.unit).toBe('cm');
        if (level === 'basic') expect(spec.kind === 'together' || spec.kind === 'cutOff').toBe(true);
        if (level !== 'hard') expect(spec.kind).not.toBe('missing');
      }
    }
  });

  it('draws two parts that add up to the total, from the same numbers as the answer', () => {
    const random = seededRandom(13);
    for (const level of LEVELS) {
      for (const q of LENGTH_BUILDERS.grade2LengthAddSub({ difficultyId: level, count: 60 }, random)) {
        const { visual, response, math } = q.payload!;
        if (visual.kind !== 'segments') throw new Error('segments expected');
        expect(visual.parts[0] + visual.parts[1]).toBe(visual.total);
        const hiddenValue = visual.unknown === 'total' ? visual.total : visual.parts[visual.unknown];
        expect(String(hiddenValue)).toBe(q.answer);
        expect(math).toBeTruthy();
        expect(response).toBe(level === 'hard' ? 'entry' : 'choice');
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(4);
        expect(q.grade!(q.answer)).toBe(true);
        expect(q.grade!(String(Number(q.answer) + 1))).toBe(false);
      }
    }
  });
});

describe('determinism', () => {
  it('replays the same session for the same seed and differs for another', () => {
    for (const [id, build] of Object.entries(LENGTH_BUILDERS)) {
      for (const level of LEVELS) {
        const a = build({ difficultyId: level, count: 10 }, seededRandom(99));
        const b = build({ difficultyId: level, count: 10 }, seededRandom(99));
        const c = build({ difficultyId: level, count: 10 }, seededRandom(100));
        expect(plain(a.map((q) => [q.answer, q.options, q.payload])), id).toEqual(plain(b.map((q) => [q.answer, q.options, q.payload])));
        expect(plain(a.map((q) => q.options)), id).not.toEqual(plain(c.map((q) => q.options)));
        expect(a).toHaveLength(10);
      }
    }
  });
});

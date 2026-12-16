import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingActivityDefinition, TrainingQuestion } from '../../../types/training';
import { parseDecimal, roundUnits, UNITS } from '../dec';
import { calcBuilder, columnWork, generateVertical, hasChain, marksFor, missingBuilder, regroupCount, verticalBuilder } from '../addSub';
import { storyBuilder } from '../story';
import { compareBuilder } from '../compare';
import { convertBuilder, sameFraction } from '../convert';
import { lineBuilder } from '../line';
import { commonBuilder, convertPctBuilder, meaningBuilder, ofBuilder } from '../percent';
import { placeBuilder } from '../place';
import { readBuilder } from '../read';
import { roundBuilder } from '../round';
import { seqBuilder } from '../sequence';
import { cellFill } from '../visuals/gridMath';
import { GRADE5_DEC_TOPICS } from '../registry';
import type { G5Builder } from '../common';
import type { G5Payload } from '../types';

const LEVELS = ['basic', 'intermediate', 'hard'] as const;

function build(builder: G5Builder, difficulty: string, seed: number, count = 60): TrainingQuestion<G5Payload>[] {
  return builder({ difficultyId: difficulty, count }, seededRandom(seed));
}

/** Reads "a op b = ?" style math: the numbers in the text, in order. */
const numbers = (text: string): number[] => (text.match(/\d+(?:\.\d+)?/g) ?? []).map((n) => parseDecimal(n)!);

function eachLevel(builder: G5Builder, check: (q: TrainingQuestion<G5Payload>, difficulty: (typeof LEVELS)[number]) => void) {
  for (const level of LEVELS) for (const seed of [1, 7, 2024]) for (const q of build(builder, level, seed, 40)) check(q, level);
}

describe('every question of every activity is well formed', () => {
  for (const entry of GRADE5_DEC_TOPICS) {
    for (const activity of entry.activities as TrainingActivityDefinition<G5Payload>[]) {
      it(`${activity.id}: distinct options holding the answer, graded by value, typed answers from the right level`, () => {
        for (const level of LEVELS) {
          const questions = activity.generateQuestions({ difficultyId: level, count: 60 });
          expect(questions).toHaveLength(60);
          for (const q of questions) {
            expect(q.options).toContain(q.answer);
            expect(new Set(q.options).size).toBe(q.options.length);
            expect(q.options.length).toBeGreaterThanOrEqual(3);
            expect(q.grade ? q.grade(q.answer) : true).toBe(true);
            const wrong = q.options.filter((option) => option !== q.answer);
            for (const option of wrong) expect(q.grade ? q.grade(option) : option === q.answer, `${q.prompt} / ${option}`).toBe(false);
            const p = q.payload!;
            expect(p.promptKey.startsWith('grade5Dec.')).toBe(true);
            expect(p.explainKey.startsWith('grade5Dec.')).toBe(true);
            expect(p.explainKey).not.toContain('undefined');
            expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
          }
        }
      });
    }
  }
});

describe('Grade 5 decimals are exact and sound', () => {
  it('reading: the picture, the fraction and the answer agree (tenths, hundredths, thousandths)', () => {
    eachLevel(readBuilder(), (q, level) => {
      const p = q.payload!;
      const answerUnits = p.visual.kind === 'grid' ? p.visual.whole * UNITS + (p.visual.shaded * UNITS) / p.visual.of : null;
      if (p.visual.kind === 'grid') {
        expect(parseDecimal(q.answer)).toBe(answerUnits);
        expect(p.visual.of).toBe(level === 'basic' ? 10 : level === 'intermediate' ? 100 : 1000);
      } else if (p.promptKey.endsWith('fracToDec')) {
        const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(p.math!)!;
        expect(parseDecimal(q.answer)).toBe(Number(m[1] ?? 0) * UNITS + (Number(m[2]) * UNITS) / Number(m[3]));
      } else {
        const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.answer)!;
        expect(parseDecimal(p.math!)).toBe(Number(m[1] ?? 0) * UNITS + (Number(m[2]) * UNITS) / Number(m[3]));
      }
      expect(p.response).toBe(level === 'hard' && !p.promptKey.endsWith('decToFrac') ? 'entry' : 'choice');
    });
  });

  it('the grid shades column by column; a thousandth is a tenth of a square', () => {
    expect(Array.from({ length: 100 }, (_, i) => cellFill(i, 3, 10)).filter(Boolean)).toHaveLength(30);
    expect(Array.from({ length: 100 }, (_, i) => cellFill(i, 27, 100)).filter(Boolean)).toHaveLength(27);
    const thousandths = Array.from({ length: 100 }, (_, i) => cellFill(i, 125, 1000));
    expect(thousandths.reduce((sum, v) => sum + v, 0)).toBeCloseTo(12.5, 10);
  });

  it('place value: the table shows the digits of the answer; shifts move the point', () => {
    eachLevel(placeBuilder(), (q) => {
      const p = q.payload!;
      if (p.visual.kind === 'table' && p.promptKey.endsWith('readTable')) {
        const digits = p.visual.digits;
        const text = `${digits[0]}${digits[1]}.${digits.slice(2).join('')}`;
        expect(parseDecimal(text)).toBe(parseDecimal(q.answer));
      }
      if (p.promptKey.endsWith('shift')) {
        const [a, factor] = numbers(p.math!.replace('= ?', ''));
        const mul = p.math!.includes('×');
        expect(parseDecimal(q.answer)).toBe(mul ? (a * factor) / UNITS : (a * UNITS) / factor);
      }
      if (p.promptKey.endsWith('expanded')) {
        const sum = numbers(p.math!).reduce((s, n) => s + n, 0);
        expect(parseDecimal(q.answer)).toBe(sum);
      }
      if (p.promptKey.includes('howMany')) {
        const places = Number(p.promptKey.slice(-1));
        expect(Number(q.answer)).toBe(Math.round((parseDecimal(p.math!)! * 10 ** places) / UNITS));
      }
    });
  });

  it('number line: the marker is at the answer, and every point sits inside the line', () => {
    eachLevel(lineBuilder(), (q, level) => {
      const v = q.payload!.visual;
      if (v.kind !== 'line') throw new Error('line expected');
      expect(v.places).toBe(level === 'basic' ? 1 : level === 'intermediate' ? 2 : 3);
      expect((v.hi - v.lo) / 10).toBe(10 ** (3 - v.places));
      for (const marker of v.markers) {
        expect(marker.value).toBeGreaterThan(v.lo);
        expect(marker.value).toBeLessThan(v.hi);
        expect((marker.value - v.lo) % (10 ** (3 - v.places))).toBe(0);
      }
      if (q.payload!.promptKey.endsWith('locate')) {
        expect(v.markers.find((m) => m.label === q.answer)!.value).toBe(parseDecimal(q.payload!.math!));
        expect(new Set(v.markers.map((m) => m.value)).size).toBe(4);
      } else {
        expect(v.markers[0].value).toBe(parseDecimal(q.answer));
      }
    });
  });

  it('comparing: the sign, the largest, the smallest and the order are exact', () => {
    eachLevel(compareBuilder(), (q) => {
      const p = q.payload!;
      if (p.promptKey.endsWith('sign')) {
        const [a, b] = numbers(p.math!);
        expect(q.answer).toBe(a < b ? '<' : a > b ? '>' : '=');
      } else if (p.promptKey.endsWith('order')) {
        const values = numbers(q.answer);
        expect(values).toEqual(values.slice().sort((x, y) => x - y));
        expect(numbers(p.math!).sort((x, y) => x - y)).toEqual(values);
      } else {
        const values = q.options.map((o) => parseDecimal(o)!);
        expect(parseDecimal(q.answer)).toBe(p.promptKey.endsWith('largest') ? Math.max(...values) : Math.min(...values));
      }
    });
  });

  it('sequences: equal steps, the missing term fits, counting down stays positive', () => {
    eachLevel(seqBuilder(), (q) => {
      const v = q.payload!.visual;
      if (v.kind !== 'sequence') throw new Error('sequence expected');
      if (q.payload!.promptKey.endsWith('step')) {
        const [a, b, c] = v.terms.map((t) => parseDecimal(t!)!);
        expect(b - a).toBe(c - b);
        expect(parseDecimal(q.answer)).toBe(Math.abs(b - a));
        return;
      }
      const terms = v.terms.map((t) => (t === null ? parseDecimal(q.answer)! : parseDecimal(t)!));
      const step = terms[1] - terms[0];
      for (let i = 1; i < terms.length; i += 1) expect(terms[i] - terms[i - 1]).toBe(step);
      expect(Math.min(...terms)).toBeGreaterThan(0);
    });
  });

  it('adding and subtracting: the answer is exact, never negative, and the levels use the intended shapes', () => {
    eachLevel(calcBuilder(), (q, level) => {
      const [a, b] = numbers(q.payload!.math!.replace('= ?', ''));
      const result = q.payload!.math!.includes('−') ? a - b : a + b;
      expect(result).toBeGreaterThan(0);
      expect(parseDecimal(q.answer)).toBe(result);
      if (level === 'basic') expect(Math.max(a, b)).toBeLessThanOrEqual(30 * UNITS);
    });
  });

  it('missing numbers: putting the answer back makes the equation true', () => {
    eachLevel(missingBuilder(), (q) => {
      const text = q.payload!.math!;
      const x = parseDecimal(q.answer)!;
      const filled = text.replace('?', q.answer);
      const [left, right] = filled.split('=');
      const evaluate = (side: string) => {
        const [first, op, second] = side.trim().split(/\s+/);
        if (!op) return parseDecimal(first)!;
        return op === '+' ? parseDecimal(first)! + parseDecimal(second)! : parseDecimal(first)! - parseDecimal(second)!;
      };
      expect(evaluate(left)).toBe(evaluate(right));
      expect(x).toBeGreaterThan(0);
    });
  });

  it('column calculations: the points are under each other, the marks match the regrouping and the answer is exact', () => {
    for (const level of LEVELS) {
      for (const q of build(verticalBuilder(), level, 11, 80)) {
        const v = q.payload!.visual;
        if (v.kind !== 'vertical') throw new Error('vertical expected');
        const a = parseDecimal(v.top)!;
        const b = parseDecimal(v.bottom)!;
        expect(parseDecimal(q.answer)).toBe(v.op === '+' ? a + b : a - b);
        expect(a - (v.op === '−' ? b : 0)).toBeGreaterThan(0);
        const work = columnWork(a, b, v.op, v.resultShape);
        if (level === 'basic') expect(regroupCount(work)).toBe(0);
        else expect(regroupCount(work)).toBeGreaterThan(0);
        if (level === 'intermediate') expect(hasChain(work)).toBe(false);
        expect(v.marks).toEqual(level === 'hard' ? [] : marksFor(work, v.op));
        expect(q.payload!.response).toBe(level === 'basic' ? 'choice' : 'entry');
      }
    }
    // 3.68 + 0.27: only the hundredths column carries
    const work = columnWork(3680, 270, '+', '3.95');
    expect(work.carry.filter(Boolean)).toHaveLength(1);
    expect(regroupCount(columnWork(30000, 10900, '−', '19.1'))).toBeGreaterThan(0);
    expect(generateVertical('hard', seededRandom(3)).result).toBeGreaterThan(0);
  });

  it('stories: the number sentence behind each story gives the answer', () => {
    eachLevel(storyBuilder(), (q) => {
      const p = q.payload!;
      const [v1, v2, v3] = ['v1', 'v2', 'v3'].map((k) => parseDecimal(String(p.promptParams?.[k] ?? '0'))!);
      const kind = p.promptKey.split('.').pop();
      const expected: Record<string, number> = {
        moneyTotal: v1 + v2,
        moneyChange: v1 - v2,
        moneyChange2: v3 - v1 - v2,
        heightTaller: v1 + v2,
        heightDiff: v1 - v2,
        weightTotal: v1 + v2,
        pourLeft: v1 - v2,
        jumpMore: v1 - v2,
      };
      expect(parseDecimal(q.answer)).toBe(expected[kind!]);
      expect(p.entryUnit).toMatch(/^i18n:grade5Dec\.addSub\.unit\./);
      if (kind!.startsWith('money')) expect(String(p.promptParams!.v1)).toMatch(/\.\d\d$/);
    });
  });

  it('fractions and decimals: a fraction and its decimal are equal, options are never an equal fraction', () => {
    eachLevel(convertBuilder(), (q) => {
      const p = q.payload!;
      if (p.promptKey.endsWith('fracToDec')) {
        const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(p.math!)!;
        expect(parseDecimal(q.answer)! * Number(m[3])).toBe((Number(m[1] ?? 0) * Number(m[3]) + Number(m[2])) * UNITS);
      } else if (p.promptKey.endsWith('decToFrac')) {
        const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.answer)!;
        expect(parseDecimal(p.math!)! * Number(m[3])).toBe((Number(m[1] ?? 0) * Number(m[3]) + Number(m[2])) * UNITS);
        for (const option of q.options.filter((o) => o !== q.answer)) expect(sameFraction(option, q.answer), option).toBe(false);
      } else {
        const m = /^(\d+)\/(\d+) = \?\/(\d+)$/.exec(p.math!)!;
        expect(Number(q.answer) * Number(m[2])).toBe(Number(m[1]) * Number(m[3]));
      }
    });
  });

  it('rounding: the nearest whole number or tenth, halves go up, the line brackets the number', () => {
    for (const to of ['whole', 'tenth'] as const) {
      eachLevel(roundBuilder(to), (q, level) => {
        const n = parseDecimal(q.payload!.math!.split(' ')[0])!;
        const unit = to === 'whole' ? UNITS : 100;
        expect(parseDecimal(q.answer)).toBe(roundUnits(n, unit));
        expect(n % unit).not.toBe(0);
        if (level === 'basic') expect(n % unit).not.toBe(unit / 2);
        const v = q.payload!.visual;
        if (v.kind === 'line') {
          expect(v.markers[0].value).toBe(n);
          expect(v.hi - v.lo).toBe(unit);
          expect([v.lo, v.hi]).toContain(parseDecimal(q.answer));
        }
      });
    }
  });
});

describe('Grade 5 percent is sound', () => {
  it('pictures: the shaded squares are the percent; over 100% uses whole squares', () => {
    eachLevel(meaningBuilder(), (q, level) => {
      const v = q.payload!.visual;
      if (v.kind !== 'grid') throw new Error('grid expected');
      const percent = v.whole * 100 + v.shaded;
      if (q.payload!.promptKey.endsWith('gridToPercent')) expect(parseDecimal(q.answer)).toBe(percent * UNITS);
      else expect(q.answer).toBe(`${percent}/100`);
      if (level !== 'hard') expect(percent).toBeLessThanOrEqual(100);
      else expect(percent).toBeGreaterThan(1);
    });
  });

  it('conversions: fraction, percent and decimal are the same number', () => {
    eachLevel(convertPctBuilder(), (q) => {
      const p = q.payload!;
      const key = p.promptKey.split('.').pop();
      if (key === 'fracToPct') expect(parseDecimal(q.answer)! / UNITS).toBe(numbers(p.math!)[0] / UNITS);
      if (key === 'pctToFrac') expect(q.answer).toBe(`${parseDecimal(p.math!)! / UNITS}/100`);
      if (key === 'pctToDec') expect(parseDecimal(q.answer)! * 100).toBe(parseDecimal(p.math!)!);
      if (key === 'decToPct') expect(parseDecimal(q.answer)!).toBe(parseDecimal(p.math!)! * 100);
    });
  });

  it('common percents: a jug, and fractions with their percent', () => {
    eachLevel(commonBuilder(), (q) => {
      const p = q.payload!;
      const key = p.promptKey.split('.').pop();
      if (key === 'bar') expect(parseDecimal(q.answer)! / UNITS).toBe((p.visual as { percent: number }).percent);
      if (key === 'fracToPct2') {
        const [n, d] = p.math!.split('/').map(Number);
        expect(parseDecimal(q.answer)! * d).toBe(n * 100 * UNITS);
      }
      if (key === 'pctToFrac2') {
        const [n, d] = q.answer.split('/').map(Number);
        expect(parseDecimal(p.math!)! * d).toBe(n * 100 * UNITS);
        for (const option of q.options.filter((o) => o !== q.answer)) expect(sameFraction(option, q.answer)).toBe(false);
      }
    });
  });

  it('percent of a quantity: whole-number results, and "what percent" is exact', () => {
    eachLevel(ofBuilder(), (q, level) => {
      const p = q.payload!;
      if (p.promptKey.endsWith('whatPercent')) {
        const { part, n } = p.promptParams as { part: number; n: number };
        expect(parseDecimal(q.answer)! * n).toBe(part * 100 * UNITS);
        expect(level).toBe('hard');
      } else {
        const { p: percent, n } = p.promptParams as { p: number; n: number };
        expect(Number(q.answer)).toBe((percent * n) / 100);
        expect(Number.isInteger(Number(q.answer))).toBe(true);
        if (level === 'basic') expect([50, 10, 25, 100]).toContain(percent);
      }
    });
  });
});

describe('generators never fail, whatever the seed', () => {
  it('builds 25 questions for 60 seeds, every level, every activity', () => {
    const builders: G5Builder[] = [readBuilder(), placeBuilder(), lineBuilder(), compareBuilder(), seqBuilder(), calcBuilder(), missingBuilder(), verticalBuilder(), storyBuilder(), convertBuilder(), roundBuilder('whole'), roundBuilder('tenth'), meaningBuilder(), convertPctBuilder(), commonBuilder(), ofBuilder()];
    for (const builder of builders) {
      for (const level of LEVELS) {
        for (let seed = 100; seed < 160; seed += 1) {
          const questions = build(builder, level, seed, 25);
          expect(questions).toHaveLength(25);
          for (const q of questions) expect(q.options).toContain(q.answer);
        }
      }
    }
  });

  it('varies: no activity gives one repeated question at any level', () => {
    for (const entry of GRADE5_DEC_TOPICS) {
      for (const activity of entry.activities) {
        for (const level of LEVELS) {
          const keys = new Set(activity.generateQuestions({ difficultyId: level, count: 20 }).map((q) => `${q.payload!.math ?? ''}|${q.prompt}|${q.answer}`));
          expect(keys.size, `${activity.id} ${level}`).toBeGreaterThan(4);
        }
      }
    }
  });
});

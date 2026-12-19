import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { parseDecimal } from '../../../grade5/decimals/dec';
import type { G6Builder } from '../common';
import {
  assertSoundLine,
  assertSoundMatch,
  assertSoundPlace,
  assertSoundRead,
  generateLine,
  generateMatch,
  generatePlace,
  generateRead,
  hiOf,
  matchBuilder,
  placeBuilder,
  placesFor,
  readBuilder,
  stepBuilder,
  tickAt,
} from '../line';
import { assertSoundBetween, assertSoundCount, assertSoundMid, betweenBuilder, countBetween, countBuilder, generateBetween, generateCount, generateMid, midBuilder } from '../density';
import { eachSpec, expectSound, LEVELS, SEEDS } from '../../decimalOps/__tests__/support';
import { sameDecimal, scaled } from '../../decimalOps/__tests__/support';

const LINE: Record<string, G6Builder> = { read: readBuilder, step: stepBuilder, place: placeBuilder, match: matchBuilder };
const DENSITY: Record<string, G6Builder> = { between: betweenBuilder, count: countBuilder, mid: midBuilder };

const questions = (build: G6Builder, level: (typeof LEVELS)[number], seed: number, count = 30) => build({ difficultyId: level, count }, seededRandom(seed));
/** A decimal literal in thousandths, independent of the app parser. */
const thousandths = (text: string) => Math.round(scaled(text).n * 10 ** (3 - scaled(text).s));

describe('Grade 6 line and density: every generated question is sound', () => {
  it('has one right answer, an explanation and keys in its own namespace', () => {
    expectSound(LINE, 'grade6LineDensity.line');
    expectSound(DENSITY, 'grade6LineDensity.density');
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries({ ...LINE, ...DENSITY })) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(3);
    }
  });
});

describe('Grade 6 number line: the picture and the answer come from the same numbers', () => {
  it('lines have ten equal steps of at most three places', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateLine(level, random), (spec) => {
        assertSoundLine(spec);
        expect(placesFor(spec)).toBeLessThanOrEqual(3);
        expect(hiOf(spec) - spec.lo).toBe(spec.step * 10);
      });
      eachSpec((random) => generateRead(level, random), assertSoundRead);
      eachSpec((random) => generatePlace(level, random), assertSoundPlace);
      eachSpec((random) => generateMatch(level, random), assertSoundMatch);
    }
  });

  it('read: the marker is at lo + k steps, and that is the answer', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(readBuilder, level, seed)) {
          const [, lo, step, k] = question.prompt.split(' ').map(Number);
          const visual = question.payload!.visual;
          expect(visual.kind).toBe('line');
          if (visual.kind !== 'line') continue;
          expect(visual.lo).toBe(lo);
          expect(visual.hi).toBe(lo + 10 * step);
          expect(visual.markers).toHaveLength(1);
          expect(visual.markers[0].value).toBe(lo + k * step);
          expect(thousandths(question.answer)).toBe(lo + k * step);
          expect(visual.markers[0].value).toBeGreaterThan(visual.lo);
          expect(visual.markers[0].value).toBeLessThan(visual.hi);
        }
      }
    }
  });

  it('step: one tenth of the distance between the two ends shown', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(stepBuilder, level, seed)) {
          const params = question.payload!.promptParams as { lo: string; hi: string };
          expect(thousandths(question.answer) * 10).toBe(thousandths(params.hi) - thousandths(params.lo));
          const visual = question.payload!.visual;
          if (visual.kind === 'line') expect([visual.lo, visual.hi]).toEqual([thousandths(params.lo), thousandths(params.hi)]);
        }
      }
    }
  });

  it('place: four lettered marks left to right, and the letter of the number asked about is the answer', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(placeBuilder, level, seed)) {
          const visual = question.payload!.visual;
          if (visual.kind !== 'line') throw new Error('place needs a line');
          expect(visual.markers.map((marker) => marker.label)).toEqual(['A', 'B', 'C', 'D']);
          const values = visual.markers.map((marker) => marker.value);
          expect([...values].sort((a, b) => a - b)).toEqual(values);
          expect(new Set(values).size).toBe(4);
          const asked = thousandths(question.payload!.math!);
          const hits = visual.markers.filter((marker) => marker.value === asked);
          expect(hits).toHaveLength(1);
          expect(question.answer).toBe(hits[0].label);
          expect(question.options).toEqual(['A', 'B', 'C', 'D']);
        }
      }
    }
  });

  it('match: the fraction or percent names the marked point', () => {
    const kinds = new Set<string>();
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(matchBuilder, level, seed)) {
          const visual = question.payload!.visual;
          if (visual.kind !== 'line') throw new Error('match needs a line');
          const value = visual.markers[0].value; // thousandths of 1
          const kind = question.prompt.split(' ')[1];
          kinds.add(kind);
          if (kind === 'fraction') {
            const [n, d] = question.answer.split('/').map(Number);
            expect(n * 1000, question.prompt).toBe(value * d);
            for (const option of question.options.filter((text) => text !== question.answer)) {
              const [x, y] = option.split('/').map(Number);
              expect(x * 1000 === value * y, `${question.prompt} ${option}`).toBe(false);
            }
          } else {
            expect(sameDecimal(question.answer, String(value / 10)), question.prompt).toBe(true);
            expect(question.payload!.entryUnit).toBe('%');
            expect(question.grade!(`${question.answer}%`)).toBe(true);
          }
          expect(value).toBeLessThanOrEqual(1000);
        }
      }
    }
    expect([...kinds].sort()).toEqual(['fraction', 'percent']);
    expect(tickAt({ lo: 100, step: 50 }, 2)).toBe(200);
  });
});

describe('Grade 6 density: answers match an independent calculation', () => {
  it('between: choices have exactly one number inside; typed answers are graded as strictly between', () => {
    for (const level of LEVELS) eachSpec((random) => generateBetween(level, random), assertSoundBetween);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(betweenBuilder, level, seed)) {
          const [, lo, hi] = question.prompt.split(' ');
          const inside = (text: string) => thousandths(text) > thousandths(lo) && thousandths(text) < thousandths(hi);
          expect(inside(question.answer), question.prompt).toBe(true);
          if (question.payload!.response === 'choice') {
            expect(question.options.filter(inside), question.prompt).toEqual([question.answer]);
            expect(level).toBe('basic');
          } else {
            expect(question.grade!(lo), question.prompt).toBe(false);
            expect(question.grade!(hi), question.prompt).toBe(false);
            expect(question.grade!(question.answer), question.prompt).toBe(true);
            expect(question.grade!('0'), question.prompt).toBe(thousandths(lo) < 0);
            // any other number strictly between is accepted too
            const typed = thousandths(lo) + 1;
            const text = (typed / 1000).toFixed(3);
            expect(question.grade!(text), `${question.prompt} ${text}`).toBe(typed < thousandths(hi));
          }
        }
      }
    }
  });

  it('count: the numbers of the unit between the ends, counted one by one', () => {
    for (const level of LEVELS) eachSpec((random) => generateCount(level, random), assertSoundCount);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(countBuilder, level, seed)) {
          const [, unit, lo, hi] = question.prompt.split(' ');
          const size = unit === 'tenths' ? 100 : unit === 'hundredths' ? 10 : 1;
          let counted = 0;
          for (let value = thousandths(lo) + size; value < thousandths(hi); value += size) counted += 1;
          expect(Number(question.answer), question.prompt).toBe(counted);
          expect(countBetween({ unit: unit as 'tenths', lo: thousandths(lo), hi: thousandths(hi) })).toBe(counted);
        }
      }
    }
  });

  it('mid: the middle is as far from one end as from the other', () => {
    for (const level of LEVELS) eachSpec((random) => generateMid(level, random), assertSoundMid);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(midBuilder, level, seed)) {
          const [, lo, hi] = question.prompt.split(' ');
          const mid = thousandths(question.answer);
          expect(mid - thousandths(lo), question.prompt).toBe(thousandths(hi) - mid);
          expect(parseDecimal(question.answer)).toBe(mid);
        }
      }
    }
  });
});

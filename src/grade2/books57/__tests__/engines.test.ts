import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { FACTS_BUILDERS, generateAddTable, generateBridge, generateDiff, generateHalves, generatePartWhole, generateSubTerms } from '../facts';
import {
  DAY_PART_HOURS,
  DAY_PARTS,
  EVENT_KEYS,
  LENGTH_ITEMS,
  MEASURES_BUILDERS,
  clockChoices,
  durationParts,
  generateClock24,
  generateDayParts,
  generateDraw,
  generateElapsed,
  generateEventOrder,
  generateHands,
  generateLengthOrder,
  generateRuler,
  generateSegments,
  partOfHour,
} from '../measures';
import { MULT_BUILDERS, generateArray, generateEqualGroups } from '../mult';
import { NUMBERS_BUILDERS, generateBetween, generateBoardBig, generateOrder, generatePlacement, generateTicks } from '../numbers';
import { OPS_BUILDERS, generateJumpAdd, generateJumpSub, generateSplitAdd, generateSubFrom100 } from '../ops';
import { LEVELS, checkJumps, forEachQuestion, visualOf } from './soundness';

const LOTS = 150;
const each = (fn: (seed: number, level: (typeof LEVELS)[number]) => void, seeds = LOTS) => {
  for (const level of LEVELS) for (let seed = 1; seed <= seeds; seed += 1) fn(seed, level);
};

describe('facts to 20 (book 5)', () => {
  it('whole and parts: the parts add up to the whole, exactly one number is hidden, the answer is the hidden number', () => {
    each((seed, level) => {
      const spec = generatePartWhole(level, seededRandom(seed));
      expect(spec.parts.reduce((a, b) => a + b, 0)).toBe(spec.whole);
      expect(spec.parts.length).toBe(level === 'hard' ? 3 : 2);
      expect(spec.parts.every((part) => part >= 1)).toBe(true);
      expect(spec.whole).toBeLessThanOrEqual(level === 'basic' ? 15 : 20);
    });
    forEachQuestion(FACTS_BUILDERS.g2b57PartWhole, 30, (question) => {
      const visual = visualOf(question, 'partWhole');
      const hiddenCount = [visual.whole, ...visual.parts].filter((value) => value === null).length;
      expect(hiddenCount).toBe(1);
      const shown = visual.parts.filter((p): p is number => p !== null).reduce((a, b) => a + b, 0);
      expect(Number(question.answer)).toBe(visual.whole === null ? shown : visual.whole - shown);
    });
  });

  it('difference template: big minus small is the difference, one of the three is hidden', () => {
    each((seed, level) => {
      const spec = generateDiff(level, seededRandom(seed));
      expect(spec.big - spec.small).toBe(spec.diff);
      expect(spec.small).toBeGreaterThanOrEqual(1);
      expect(spec.big).toBeLessThanOrEqual(level === 'basic' ? 20 : level === 'intermediate' ? 50 : 100);
      if (level === 'basic') expect(spec.unknown).toBe('diff');
    });
    forEachQuestion(FACTS_BUILDERS.g2b57DiffTemplate, 30, (question) => {
      const { big, small, diff } = visualOf(question, 'difference');
      expect([big, small, diff].filter((v) => v === null)).toHaveLength(1);
      const answer = Number(question.answer);
      if (diff === null) expect(big! - small!).toBe(answer);
      else if (small === null) expect(big! - diff).toBe(answer);
      else expect(small + diff).toBe(answer);
    });
  });

  it('subtraction terms: the right name, a unique exercise with the given difference, a unique smallest pair', () => {
    each((seed, level) => {
      const spec = generateSubTerms(level, seededRandom(seed));
      if (spec.kind === 'name') {
        const { a, b, c } = spec.exercise!;
        expect(a - b).toBe(c);
        expect(new Set([a, b, c]).size).toBe(3);
        expect(spec.answer).toBe(spec.term);
      } else if (spec.kind === 'withDifference') {
        const diffs = spec.choices!.map((text) => {
          const [x, y] = text.split(' − ').map(Number);
          return x - y;
        });
        expect(diffs.filter((d) => d === spec.diff)).toHaveLength(1);
        expect(spec.choices![0]).toBe(spec.answer);
      } else {
        const gap = (text: string) => {
          const [x, y] = text.split(', ').map(Number);
          return Math.abs(x - y);
        };
        const smallestOverall = Math.min(...spec.numbers!.flatMap((x, i) => spec.numbers!.slice(i + 1).map((y) => Math.abs(x - y))));
        expect(gap(spec.answer)).toBe(smallestOverall);
        for (const other of spec.choices!.slice(1)) expect(gap(other)).toBeGreaterThan(smallestOverall);
      }
    });
    forEachQuestion(FACTS_BUILDERS.g2b57SubTerms, 30, () => undefined);
  });

  it('bridging through ten: the jumps add up, the answer is what the kind asks', () => {
    each((seed, level) => {
      const spec = generateBridge(level, seededRandom(seed));
      if (spec.kind === 'subtract') {
        expect(spec.a).toBeGreaterThan(10);
        expect(spec.b).toBeGreaterThan(spec.toTen);
        expect(spec.answer).toBe(spec.a - spec.b);
      } else {
        expect(spec.a + spec.toTen).toBe(10);
        expect(spec.a).toBeGreaterThanOrEqual(6);
        expect(spec.a).toBeLessThanOrEqual(9);
        expect(spec.a + spec.b).toBeGreaterThan(10);
      }
      if (level === 'basic') expect(['tokens', 'firstLanding']).toContain(spec.kind);
    });
    forEachQuestion(FACTS_BUILDERS.g2b57Bridge, 40, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind === 'jumps') checkJumps(visual.start, visual.steps, Number(question.answer));
      if (visual.kind === 'tenFrames') expect(10 - visual.a).toBe(Number(question.answer));
    });
  });

  it('the addition table has headers 5-8 and 8-10 at the basic level; its hidden cell or header is derived from the others', () => {
    each((seed, level) => {
      const spec = generateAddTable(level, seededRandom(seed));
      if (spec.kind === 'related') return;
      if (level === 'basic') {
        expect(spec.cols).toEqual([5, 6, 7, 8]);
        expect(spec.rows).toEqual([8, 9, 10]);
        expect(spec.kind).toBe('cell');
      }
    });
    forEachQuestion(FACTS_BUILDERS.g2b57AddTable, 40, (question) => {
      const visual = question.payload!.visual;
      const answer = Number(question.answer);
      if (visual.kind === 'lines') {
        expect(visual.lines[2]).toContain('?');
        const [x, y] = visual.lines[0].split(' = ')[0].split(' + ').map(Number);
        expect(x + y).toBe(answer);
        return;
      }
      expect(visual.kind).toBe('table');
      if (visual.kind !== 'table') return;
      // every filled cell is the sum of its headers; the hidden number is recovered from them
      let found = false;
      visual.rowHeads.forEach((row, r) =>
        visual.colHeads.forEach((col, c) => {
          const cell = visual.cells[r][c];
          if (row !== null && col !== null && cell !== null) expect(cell).toBe(row + col);
          if (cell === null) {
            found = true;
            expect(row! + col!).toBe(answer);
          }
          if (row === null && cell !== null) {
            found = true;
            expect(cell - col!).toBe(answer);
          }
          if (col === null && cell !== null && visual.rowHeads[r] !== null) {
            found = true;
            expect(cell - row!).toBe(answer);
          }
        }),
      );
      expect(found).toBe(true);
    });
  });

  it('halves: the whole is even for the equal-parts kinds, yes/no follows parity', () => {
    each((seed, level) => {
      const spec = generateHalves(level, seededRandom(seed));
      if (spec.kind === 'yesNo') {
        expect(spec.answer).toBe(spec.whole % 2 === 0 ? 'yes' : 'no');
      } else {
        expect(Number(spec.answer) * 2).toBe(spec.whole);
        expect(spec.whole).toBeLessThanOrEqual(level === 'basic' ? 12 : 20);
      }
    });
    forEachQuestion(FACTS_BUILDERS.g2b57Halves, 30, () => undefined);
  });
});

describe('numbers (book 5 ch. 8, book 7 ch. 5)', () => {
  it('between tens: the number lies strictly between two whole tens, the line is the interval', () => {
    each((seed, level) => {
      const spec = generateBetween(level, seededRandom(seed));
      expect(spec.n % 10).not.toBe(0);
      expect(spec.low).toBeLessThan(spec.n);
      expect(spec.n).toBeLessThan(spec.low + 10);
      expect(spec.n).toBeLessThanOrEqual(level === 'basic' ? 62 : 99);
    });
    forEachQuestion(NUMBERS_BUILDERS.g2b57BetweenTens, 30, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind === 'ticks') {
        expect(visual.marker!.value).toBeGreaterThan(visual.from);
        expect(visual.marker!.value).toBeLessThan(visual.to);
        expect(visual.to - visual.from).toBe(10);
        expect(question.answer).toBe(`${visual.from}-${visual.to}`);
      }
    });
  });

  it('placement: options are spread out, the marker is at the answer, the nearest ten is the nearest', () => {
    each((seed, level) => {
      const spec = generatePlacement(level, seededRandom(seed));
      if (spec.kind === 'nearestTen') {
        expect(Math.abs(spec.n - spec.answer)).toBeLessThan(5);
        expect(spec.answer % 10).toBe(0);
      } else {
        const gap = level === 'basic' ? 20 : 12;
        for (const a of spec.options) for (const b of spec.options) if (a !== b) expect(Math.abs(a - b)).toBeGreaterThanOrEqual(gap);
        expect(spec.options).toContain(spec.answer);
        expect(spec.answer).toBeGreaterThan(spec.from);
        expect(spec.answer).toBeLessThan(spec.to);
      }
    });
    forEachQuestion(NUMBERS_BUILDERS.g2b57Placement, 30, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind === 'ticks') expect(visual.marker!.value).toBe(Number(question.answer));
    });
  });

  it('tick lines: ten steps, the marker at the answer, two labels that are not the marker, up to 1,000', () => {
    each((seed, level) => {
      const spec = generateTicks(level, seededRandom(seed));
      expect(spec.markerIndex).toBeGreaterThanOrEqual(1);
      expect(spec.markerIndex).toBeLessThanOrEqual(9);
      expect(spec.labelIndexes).not.toContain(spec.markerIndex);
      expect(new Set(spec.labelIndexes).size).toBe(2);
      expect(spec.answer).toBe(spec.from + spec.markerIndex * spec.step);
      expect(spec.from + 10 * spec.step).toBeLessThanOrEqual(level === 'hard' ? 1000 : 200);
      expect(spec.step).toBe(level === 'basic' ? 1 : level === 'hard' ? 10 : spec.step);
    });
    forEachQuestion(NUMBERS_BUILDERS.g2b57LineTicks, 30, (question) => {
      const visual = visualOf(question, 'ticks');
      expect(visual.marker!.value).toBe(Number(question.answer));
      expect(visual.labels).not.toContain(visual.marker!.value);
      expect((visual.to - visual.from) / visual.step).toBe(10);
      for (const label of visual.labels) expect((label - visual.from) % visual.step).toBe(0);
    });
  });

  it('the hundred board past 100: rows go up by 1 and columns by 10, the hidden number fits, ranges by level', () => {
    each((seed, level) => {
      const spec = generateBoardBig(level, seededRandom(seed));
      const flat = spec.rows.flat();
      expect(flat.filter((v) => v === null)).toHaveLength(1);
      spec.rows.forEach((row, r) =>
        row.forEach((value, c) => {
          const expected = (spec.rows[0][0] ?? spec.rows[0][1]! - 1) + r * 10 + c;
          if (value === null) expect(spec.answer).toBe(expected);
          else {
            if (r > 0 || spec.rows[0][0] !== null) expect(value).toBe(expected);
          }
        }),
      );
      expect(spec.answer).toBeGreaterThan(100);
      expect(spec.answer).toBeLessThanOrEqual(level === 'basic' ? 200 : level === 'intermediate' ? 500 : 1000);
      if (level === 'basic') expect(Math.floor((spec.answer - 1) / 100)).toBe(1);
    });
    forEachQuestion(NUMBERS_BUILDERS.g2b57BoardBig, 30, () => undefined);
  });

  it('ordering: the right option is the sorted list, neighbours differ by one', () => {
    each((seed, level) => {
      const spec = generateOrder(level, seededRandom(seed));
      if (spec.kind === 'neighbor') {
        expect(Number(spec.answer)).toBe(spec.direction === 'before' ? spec.numbers[0] - 1 : spec.numbers[0] + 1);
        return;
      }
      const listed = spec.answer.split(', ').map(Number);
      const sorted = [...listed].sort((a, b) => a - b);
      expect(listed).toEqual(spec.direction === 'up' ? sorted : sorted.reverse());
      expect(new Set(spec.options).size).toBe(4);
      expect(spec.options).toContain(spec.answer);
      expect(Math.max(...listed)).toBeLessThanOrEqual(level === 'basic' ? 99 : level === 'intermediate' ? 200 : 999);
    });
    forEachQuestion(NUMBERS_BUILDERS.g2b57Order, 30, () => undefined);
  });
});

describe('operations (book 6 ch. 3, book 7 ch. 2)', () => {
  it('100 minus a number: the column and the answer agree, regrouping from zero, ranges by level', () => {
    each((seed, level) => {
      const spec = generateSubFrom100(level, seededRandom(seed));
      expect(spec.answer).toBe(spec.kind === 'result' ? 100 - spec.subtrahend : spec.subtrahend);
      expect(spec.subtrahend).toBeGreaterThanOrEqual(1);
      expect(spec.subtrahend).toBeLessThanOrEqual(99);
      if (level === 'basic') expect(spec.subtrahend <= 9 || spec.subtrahend % 10 === 0).toBe(true);
      if (level === 'intermediate') expect(spec.subtrahend).toBeGreaterThanOrEqual(11);
    });
    forEachQuestion(OPS_BUILDERS.g2b57SubFrom100, 30, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind === 'column') {
        expect(visual.top).toBe('100');
        expect(100 - Number(visual.bottom)).toBe(Number(question.answer));
        expect(visual.result).toHaveLength(question.answer.length);
      }
    });
  });

  it('jumps in addition: the landings follow the jumps and end at the sum; carries only from the intermediate level', () => {
    each((seed, level) => {
      const spec = generateJumpAdd(level, seededRandom(seed));
      expect(spec.steps.reduce((a, s) => a + s.delta, spec.a)).toBe(spec.a + spec.b);
      expect(spec.steps[spec.steps.length - 1].to).toBe(spec.a + spec.b);
      expect(spec.steps.every((s) => s.delta > 0)).toBe(true);
      const carries = (spec.a % 10) + (spec.b % 10) >= 10;
      if (level === 'basic') expect(carries).toBe(false);
      if (level === 'intermediate') expect(carries).toBe(true);
      expect(spec.a + spec.b).toBeLessThanOrEqual(99);
    });
    forEachQuestion(OPS_BUILDERS.g2b57JumpAdd, 40, (question) => {
      const visual = visualOf(question, 'jumps');
      checkJumps(visual.start, visual.steps, Number(question.answer));
    });
  });

  it('jumps in subtraction: back jumps, complement and difference are consistent with a - b', () => {
    each((seed, level) => {
      const spec = generateJumpSub(level, seededRandom(seed));
      expect(spec.a - spec.b).toBeGreaterThan(0);
      if (spec.kind === 'back') {
        expect(spec.steps.every((s) => s.delta! < 0)).toBe(true);
        expect(spec.start).toBe(spec.a);
      } else {
        expect(spec.start).toBe(spec.b);
        expect(spec.steps[spec.steps.length - 1].to).toBe(spec.a);
      }
      if (level === 'basic') expect(spec.kind).toBe('back');
      if (level === 'hard') expect(spec.kind).not.toBe('back');
    });
    forEachQuestion(OPS_BUILDERS.g2b57JumpSub, 40, (question) => {
      const visual = visualOf(question, 'jumps');
      checkJumps(visual.start, visual.steps, Number(question.answer));
    });
  });

  it('tens and ones apart: the helper lines are true sums', () => {
    each((seed, level) => {
      const spec = generateSplitAdd(level, seededRandom(seed));
      expect(spec.tens + spec.ones).toBe(spec.a + spec.b);
      expect(spec.tens % 10).toBe(0);
      const carries = spec.ones >= 10;
      expect(carries).toBe(level !== 'basic');
    });
    forEachQuestion(OPS_BUILDERS.g2b57SplitAdd, 40, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'lines') return;
      for (const line of visual.lines) {
        const [left, right] = line.split(' = ');
        if (right.includes('?')) continue;
        const [x, y] = left.split(' + ').map(Number);
        expect(x + y).toBe(Number(right));
      }
    });
  });
});

describe('opening of multiplication (book 6)', () => {
  it('equal groups: yes/no follows the counts, exactly one picture fits, the fix is the common number', () => {
    each((seed, level) => {
      const spec = generateEqualGroups(level, seededRandom(seed));
      const equal = (groups: number[]) => groups.every((g) => g === groups[0]);
      if (spec.kind === 'yesNo') expect(spec.answer).toBe(equal(spec.groups) ? 'yes' : 'no');
      if (spec.kind === 'pickSet') {
        expect(spec.sets.filter((set) => equal(set.groups)).map((set) => set.letter)).toEqual([spec.answer]);
      }
      if (spec.kind === 'fix') {
        const common = Number(spec.answer);
        expect(spec.groups.filter((g) => g === common).length).toBe(spec.groups.length - 1);
        expect(level).toBe('hard');
      }
    });
    forEachQuestion(MULT_BUILDERS.g2b57EqualGroups, 40, () => undefined);
  });

  it('arrays: rows and columns drawn, the answer is the product or a factor, hard shows two exercises', () => {
    each((seed, level) => {
      const spec = generateArray(level, seededRandom(seed));
      expect(spec.rows).not.toBe(spec.cols);
      expect(spec.rows * spec.cols).toBeLessThanOrEqual(36);
      expect(spec.answer).toBe(spec.kind === 'total' ? spec.rows * spec.cols : spec.cols);
    });
    forEachQuestion(MULT_BUILDERS.g2b57Array, 30, (question, level) => {
      const { rows, cols } = visualOf(question, 'array');
      const answer = Number(question.answer);
      expect([rows * cols, cols]).toContain(answer);
      if (level === 'hard') expect(question.payload!.math).toContain('\n');
    });
  });
});

describe('measures (books 5, 6, 7)', () => {
  it('ruler: the length is the difference of the marks, 0-based at the basic level', () => {
    each((seed, level) => {
      const spec = generateRuler(level, seededRandom(seed));
      expect(spec.answer).toBe(spec.to - spec.from);
      expect(spec.to).toBeLessThanOrEqual(spec.max);
      if (level === 'basic') expect(spec.from).toBe(0);
      else expect(spec.from).toBeGreaterThan(0);
      expect(spec.answer).toBeGreaterThanOrEqual(2);
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57RulerOffset, 30, (question) => {
      const visual = visualOf(question, 'ruler');
      expect(visual.to! - visual.from!).toBe(Number(question.answer));
    });
  });

  it('length order: distinct lengths at least 2 apart, the answer follows the sort', () => {
    each((seed, level) => {
      const spec = generateLengthOrder(level, seededRandom(seed));
      const lengths = spec.bars.map((bar) => bar.length);
      expect(new Set(spec.bars.map((bar) => bar.key)).size).toBe(spec.bars.length);
      for (const key of spec.bars.map((bar) => bar.key)) expect(LENGTH_ITEMS).toContain(key);
      for (const a of lengths) for (const b of lengths) if (a !== b) expect(Math.abs(a - b)).toBeGreaterThanOrEqual(2);
      expect(spec.bars.length).toBe(level === 'basic' ? 3 : 4);
      const sorted = [...spec.bars].sort((x, y) => y.length - x.length);
      const rank = { longest: 0, secondLongest: 1, secondShortest: spec.bars.length - 2, shortest: spec.bars.length - 1 }[spec.ask];
      expect(spec.answer).toBe(sorted[rank].key);
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57LengthOrder, 30, () => undefined);
  });

  it('segments: the total is the sum, a hidden part is recovered from the total (hard)', () => {
    each((seed, level) => {
      const spec = generateSegments(level, seededRandom(seed));
      expect(spec.segments.reduce((a, b) => a + b, 0)).toBe(spec.total);
      expect(spec.segments.length).toBe(level === 'basic' ? 2 : level === 'intermediate' ? 3 : spec.segments.length);
      expect(spec.hidden === -1).toBe(level !== 'hard');
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57Segments, 30, (question, level) => {
      const visual = visualOf(question, 'path');
      const shown = visual.segments.filter((s): s is number => s !== null).reduce((a, b) => a + b, 0);
      if (level === 'hard') expect(Number(question.answer)).toBe(visual.total! - shown);
      else expect(Number(question.answer)).toBe(shown);
    });
  });

  it('marking a segment: end = start + length, start = end - length, within the ruler', () => {
    each((seed, level) => {
      const spec = generateDraw(level, seededRandom(seed));
      expect(spec.answer).toBe(spec.kind === 'end' ? spec.mark + spec.length : spec.mark - spec.length);
      expect(spec.answer).toBeGreaterThanOrEqual(0);
      expect(Math.max(spec.answer, spec.mark)).toBeLessThanOrEqual(spec.max);
      expect(spec.kind).toBe(level === 'hard' ? 'start' : 'end');
      if (level === 'basic') expect(spec.mark).toBe(0);
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57DrawSegment, 30, () => undefined);
  });

  it('setting the hands: options are distinct readable clock times that include the asked one', () => {
    each((seed, level) => {
      const spec = generateHands(level, seededRandom(seed));
      expect(spec.options).toHaveLength(4);
      expect(new Set(spec.options).size).toBe(4);
      expect(spec.options).toContain(`${spec.hour}:${String(spec.minute).padStart(2, '0')}`);
      expect(spec.minute === 0 || level !== 'basic').toBe(true);
      expect([0, 15, 30, 45]).toContain(spec.minute);
      for (const option of spec.options) expect(option).toMatch(/^(1[0-2]|[1-9]):[0-5]\d$/);
    });
    expect(clockChoices(3, 0, seededRandom(1))).toHaveLength(4);
    forEachQuestion(MEASURES_BUILDERS.g2b57SetHands, 30, (question) => expect(question.payload!.optionMode).toBe('clock'));
  });

  it('24-hour clock: conversions are right in both directions, the face matches', () => {
    each((seed, level) => {
      const spec = generateClock24(level, seededRandom(seed));
      const h12 = spec.hour24 % 12 === 0 ? 12 : spec.hour24 % 12;
      if (spec.kind === 'to24') {
        expect(spec.answer).toBe(`${String(spec.hour24).padStart(2, '0')}:${String(spec.minute).padStart(2, '0')}`);
        if (level === 'basic') expect(spec.hour24).toBeGreaterThanOrEqual(15);
      } else if (spec.kind === 'from24') {
        expect(spec.answer).toBe(`${h12}:${String(spec.minute).padStart(2, '0')}|${partOfHour(spec.hour24)}`);
      } else {
        expect(spec.answer).toBe(`${h12}:${String(spec.minute).padStart(2, '0')}`);
        expect(spec.options.filter((o) => o === spec.answer)).toHaveLength(1);
      }
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57Clock24, 40, () => undefined);
  });

  it('parts of the day: every asked hour is inside its part, boundaries are never asked, five distinct parts', () => {
    expect(DAY_PARTS).toHaveLength(5);
    const all = DAY_PARTS.flatMap((part) => DAY_PART_HOURS[part]);
    expect(new Set(all).size).toBe(all.length);
    for (const borderline of [6, 11, 14, 17, 22]) expect(all).not.toContain(borderline);
    each((seed, level) => {
      const spec = generateDayParts(level, seededRandom(seed));
      expect(partOfHour(spec.hour24)).toBe(spec.part);
      if (spec.kind === 'part') {
        expect(spec.answer).toBe(spec.part);
        expect(new Set(spec.options).size).toBe(4);
      } else {
        const [hour] = spec.answer.split(':').map(Number);
        expect(partOfHour(hour)).toBe(spec.part);
        for (const option of spec.options.filter((o) => o !== spec.answer)) expect(partOfHour(Number(option.split(':')[0]))).not.toBe(spec.part);
      }
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57DayParts, 30, () => undefined);
  });

  it('elapsed time: the duration is end minus start, the later time is start plus the duration', () => {
    each((seed, level) => {
      const spec = generateElapsed(level, seededRandom(seed));
      const minutes = (t: { hour: number; minute: number }) => t.hour * 60 + t.minute;
      expect(minutes(spec.end) - minutes(spec.start)).toBe(spec.hours * 60);
      expect(spec.end.hour).toBeLessThan(24);
      if (level === 'basic') expect(Number.isInteger(spec.hours) && spec.start.minute === 0).toBe(true);
      if (spec.kind === 'duration') expect(spec.answer).toBe(String(spec.hours));
      else expect(spec.answer).toBe(`${String(spec.end.hour).padStart(2, '0')}:${String(spec.end.minute).padStart(2, '0')}`);
    });
    expect(durationParts(1)).toEqual({ key: 'h1', n: 1 });
    expect(durationParts(1.5)).toEqual({ key: 'h1half', n: 1 });
    expect(durationParts(2)).toEqual({ key: 'h2', n: 2 });
    expect(durationParts(2.5)).toEqual({ key: 'h2half', n: 2 });
    expect(durationParts(3.5)).toEqual({ key: 'hNhalf', n: 3 });
    expect(durationParts(0.5).key).toBe('half');
    forEachQuestion(MEASURES_BUILDERS.g2b57Elapsed, 40, () => undefined);
  });

  it('order of events: the times go up in the usual order of the day, the answer follows them', () => {
    each((seed, level) => {
      const spec = generateEventOrder(level, seededRandom(seed));
      expect(spec.events.length).toBe(level === 'basic' ? 3 : level === 'intermediate' ? 4 : 5);
      const times = spec.events.map((e) => e.hour * 60 + e.minute);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(new Set(times).size).toBe(times.length);
      const order = spec.events.map((e) => e.key);
      for (const key of order) expect(EVENT_KEYS).toContain(key);
      if (spec.ask === 'first') expect(spec.answer).toBe(order[0]);
      if (spec.ask === 'last') expect(spec.answer).toBe(order[order.length - 1]);
      if (spec.ask === 'after') {
        expect(order[order.indexOf(spec.anchor!) + 1]).toBe(spec.answer);
        expect(spec.options).not.toContain(spec.anchor);
      }
      expect(spec.face).toBe(level === 'basic');
    });
    forEachQuestion(MEASURES_BUILDERS.g2b57EventOrder, 30, () => undefined);
  });
});

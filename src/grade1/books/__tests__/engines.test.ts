import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { compareBuilder, indirectBuilder, unitsBuilder, cmBuilder, rulerMarkBuilder, lengthActivities } from '../length';
import { placeBuilder, leftRightBuilder, nearFarBuilder, gridPathBuilder, endOfPath, placeActivities } from '../place';
import { mixedPartsBuilder, countScatteredBuilder, tapCountBuilder, groupsActivities } from '../groups';
import { tenFrameBuilder, makeTenBuilder, quickDrawBuilder, parseDrawing, drawingValue, frameAnswer, buildActivities } from '../build';
import { clockSetBuilder, durationBuilder, daysBuilder, monthsBuilder, tableBuilder, addHours, timeTableActivities } from '../timeTable';
import { dist, parsePair, scatterPoints } from '../common';
import type { BPayload, BVisual } from '../types';

const LEVELS = ['basic', 'intermediate', 'hard'] as const;

type Builder = (input: { difficultyId: string | null; count: number }, random: () => number) => TrainingQuestion<BPayload>[];

function each(builder: Builder, check: (question: TrainingQuestion<BPayload>, level: (typeof LEVELS)[number]) => void, count = 60) {
  for (const level of LEVELS) {
    const questions = builder({ difficultyId: level, count }, seededRandom(7 + level.length));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      expect(question.payload, question.id).toBeDefined();
      if (question.payload!.response === 'choice') {
        expect(question.options).toContain(question.answer);
        expect(new Set(question.options).size, question.id).toBe(question.options.length);
        expect(question.options.length, question.id).toBeGreaterThanOrEqual(2);
      }
      check(question, level);
    }
  }
}

function visual<K extends BVisual['kind']>(question: TrainingQuestion<BPayload>, kind: K): Extract<BVisual, { kind: K }> {
  const v = question.payload!.visual;
  expect(v.kind).toBe(kind);
  return v as Extract<BVisual, { kind: K }>;
}

describe('every activity is practice only, 5/10/20, three levels, and replays with a fixed seed', () => {
  const all = [...lengthActivities, ...placeActivities, ...groupsActivities, ...buildActivities, ...timeTableActivities];
  it('lists 20 activities with unique g1b ids', () => {
    expect(all).toHaveLength(20);
    expect(new Set(all.map((a) => a.id)).size).toBe(20);
    for (const activity of all) {
      expect(activity.id.startsWith('g1b')).toBe(true);
      expect(activity.capabilities.supportsChallenge).toBe(false);
      expect(activity.capabilities.questionCounts).toEqual([5, 10, 20]);
      expect(activity.capabilities.difficulties.map((d) => d.id)).toEqual(['basic', 'intermediate', 'hard']);
    }
  });

  it('gives the same questions for the same seed', () => {
    for (const build of [compareBuilder, gridPathBuilder, quickDrawBuilder, daysBuilder, nearFarBuilder, mixedPartsBuilder] as Builder[]) {
      const a = build({ difficultyId: 'hard', count: 10 }, seededRandom(99));
      const b = build({ difficultyId: 'hard', count: 10 }, seededRandom(99));
      expect(a).toEqual(b);
    }
  });
});

describe('length', () => {
  it('direct comparison: the answer follows the drawn lengths; level boundaries hold', () => {
    each(compareBuilder, (question, level) => {
      const { bars } = visual(question, 'bars');
      const byId = Object.fromEntries(bars.map((bar) => [bar.id, bar.len]));
      const key = question.payload!.promptKey;
      const sorted = [...bars].sort((x, y) => y.len - x.len);
      if (level === 'basic') {
        expect(bars).toHaveLength(2);
        expect(bars.every((bar) => bar.offset === 0 && bar.tilt === 0)).toBe(true);
        expect(Math.abs(bars[0].len - bars[1].len)).toBeGreaterThanOrEqual(2);
      }
      if (level === 'hard') {
        expect(bars).toHaveLength(3);
        expect(new Set(bars.map((bar) => bar.len)).size).toBe(3);
      }
      if (key.endsWith('longest')) expect(question.answer).toBe(sorted[0].id);
      else if (key.endsWith('shortest')) expect(question.answer).toBe(sorted[2].id);
      else if (question.answer === 'equal') expect(byId.a).toBe(byId.b);
      else if (key.endsWith('.longer')) expect(byId[question.answer]).toBeGreaterThan(byId[question.answer === 'a' ? 'b' : 'a']);
      else expect(byId[question.answer]).toBeLessThan(byId[question.answer === 'a' ? 'b' : 'a']);
      for (const bar of bars) expect(bar.offset + bar.len).toBeLessThan(visual(question, 'bars').max);
    });
  });

  it('intermediate comparison sometimes shows equal strips and shifted starts', () => {
    const questions = compareBuilder({ difficultyId: 'intermediate', count: 80 }, seededRandom(5));
    expect(questions.some((q) => q.answer === 'equal')).toBe(true);
    expect(questions.some((q) => (q.payload!.visual as { bars: { offset: number }[] }).bars.some((bar) => bar.offset > 0))).toBe(true);
  });

  it('indirect comparison: ribbon picture or the fit question, answered from the same numbers', () => {
    let fits = 0;
    each(indirectBuilder, (question, level) => {
      const v = question.payload!.visual;
      if (v.kind === 'via') {
        expect(question.answer).toBe(v.lenA > v.lenB ? 'a' : 'b');
        expect(Math.abs(v.lenA - v.lenB)).toBeGreaterThanOrEqual(level === 'basic' ? 2 : 1);
      } else {
        fits += 1;
        expect(level).toBe('hard');
        expect(v.kind).toBe('fit');
        if (v.kind === 'fit') {
          expect(question.answer).toBe(v.stick < v.gap ? 'yes' : 'no');
          expect(v.stick).not.toBe(v.gap);
        }
      }
    });
    expect(fits).toBeGreaterThan(0);
  });

  it('units: count, compare and difference come from the drawn unit counts', () => {
    each(unitsBuilder, (question, level) => {
      const { rows } = visual(question, 'units');
      if (level === 'basic') expect(question.answer).toBe(String(rows[0].units));
      else if (level === 'intermediate') {
        const units = rows.map((row) => row.units);
        const wantLonger = question.payload!.promptKey.endsWith('.longer');
        expect(rows.find((row) => row.id === question.answer)!.units).toBe(wantLonger ? Math.max(...units) : Math.min(...units));
      }
      else expect(Number(question.answer)).toBe(Math.abs(rows[0].units - rows[1].units));
    });
  });

  it('centimetres: the answer is the length between the drawn ends, inside the ruler', () => {
    each(cmBuilder, (question, level) => {
      const v = visual(question, 'ruler');
      expect(Number(question.answer)).toBe(v.to - v.from);
      expect(v.to).toBeLessThanOrEqual(v.max);
      expect(v.max).toBe(level === 'basic' ? 10 : 15);
      if (level === 'hard') expect(v.from).toBeGreaterThan(0);
      else expect(v.from).toBe(0);
    });
  });

  it('ruler marking accepts exactly the right mark (and spellings of it)', () => {
    each(rulerMarkBuilder, (question, level) => {
      const v = visual(question, 'rulerMark');
      const target = Number(question.answer);
      expect(question.grade!(String(target))).toBe(true);
      expect(question.grade!(` 0${target} `)).toBe(true);
      expect(question.grade!(String(target + 1))).toBe(false);
      expect(question.grade!('')).toBe(false);
      expect(target).toBeLessThanOrEqual(v.max);
      expect(question.payload!.response).toBe('rulerStep');
      if (level === 'hard') expect(v.from).toBeGreaterThan(0);
    });
  });
});

describe('place and direction', () => {
  it('above / below / beside and shelf neighbours', () => {
    each(placeBuilder, (question, level) => {
      const v = question.payload!.visual;
      if (level === 'basic') {
        expect(v.kind).toBe('placeBox');
        if (v.kind === 'placeBox') expect(question.answer).toBe(v.where);
        return;
      }
      const shelf = visual(question, 'shelf');
      const focus = shelf.focus!;
      const above = question.payload!.promptKey.endsWith('whatAbove');
      const neighbour = shelf.cells[above ? focus - shelf.cols : focus + shelf.cols];
      expect(neighbour).toBe(question.answer);
      expect(shelf.cells[focus]).not.toBeNull();
      expect(new Set(shelf.cells.filter(Boolean)).size).toBe(shelf.cells.filter(Boolean).length);
      expect(shelf.rows).toBe(level === 'intermediate' ? 2 : 3);
    });
  });

  it('left and right in a row', () => {
    each(leftRightBuilder, (question, level) => {
      const row = visual(question, 'row');
      expect(new Set(row.items).size).toBe(row.items.length);
      if (level === 'hard') {
        expect(question.answer).toBe(row.focus! > row.second! ? 'right' : 'left');
        expect(row.focus).not.toBe(row.second);
      } else {
        const right = question.payload!.promptKey.endsWith('whatRight');
        expect(row.items[row.focus! + (right ? 1 : -1)]).toBe(question.answer);
        expect(row.items).toHaveLength(level === 'basic' ? 3 : 5);
      }
    });
  });

  it('nearest and farthest are decided by the drawn distances, with clear gaps', () => {
    each(nearFarBuilder, (question, level) => {
      const v = visual(question, 'nearFar');
      const ranked = [...v.items].sort((x, y) => dist(x.at, v.ref) - dist(y.at, v.ref));
      const nearest = question.payload!.promptKey.endsWith('nearest');
      expect(question.answer).toBe((nearest ? ranked[0] : ranked[ranked.length - 1]).shape);
      const ds = ranked.map((item) => dist(item.at, v.ref));
      for (let i = 1; i < ds.length; i += 1) expect(ds[i] - ds[i - 1]).toBeGreaterThanOrEqual(20);
      expect(v.items).toHaveLength(level === 'basic' ? 3 : level === 'intermediate' ? 4 : 5);
      for (const item of v.items) {
        expect(item.at.x).toBeGreaterThan(0);
        expect(item.at.x).toBeLessThan(340);
        expect(item.at.y).toBeGreaterThan(0);
        expect(item.at.y).toBeLessThan(200);
      }
    });
  });

  it('a grid path ends on the item that is the answer and stays inside the grid', () => {
    each(gridPathBuilder, (question, level) => {
      const v = visual(question, 'gridPath');
      const end = endOfPath(v.start, v.steps);
      expect(end.c).toBeGreaterThanOrEqual(0);
      expect(end.c).toBeLessThan(v.cols);
      expect(end.r).toBeGreaterThanOrEqual(0);
      expect(end.r).toBeLessThan(v.rows);
      expect(v.items.find((item) => item.c === end.c && item.r === end.r)?.shape).toBe(question.answer);
      expect(v.items).toHaveLength(4);
      expect(new Set(v.items.map((item) => `${item.c},${item.r}`)).size).toBe(4);
      expect(v.items.some((item) => item.c === v.start.c && item.r === v.start.r)).toBe(false);
      expect(v.steps.length).toBeLessThanOrEqual(level === 'basic' ? 2 : level === 'intermediate' ? 3 : 4);
      // Walk the path square by square: it never leaves the grid on the way.
      let at = { ...v.start };
      for (const step of v.steps) {
        for (let k = 0; k < step.n; k += 1) {
          at = endOfPath(at, [{ dir: step.dir, n: 1 }]);
          expect(at.c >= 0 && at.c < v.cols && at.r >= 0 && at.r < v.rows).toBe(true);
        }
      }
    });
  });
});

describe('groups and counting', () => {
  it('mixed whole and parts: counts add up and the missing part is the right group', () => {
    each(mixedPartsBuilder, (question, level) => {
      const v = visual(question, 'mixed');
      const key = question.payload!.promptKey;
      if (key.endsWith('wholeOf')) {
        expect(Number(question.answer)).toBe(v.part1!.count + v.part2!.count);
        expect(v.whole).toBeNull();
        expect(v.part1!.shape).not.toBe(v.part2!.shape);
      } else {
        const total = v.whole!.reduce((sum, group) => sum + group.count, 0);
        expect(total).toBe(v.wholeTotal);
        expect(total).toBeLessThanOrEqual(level === 'basic' ? 8 : 10);
        const other = v.whole![1];
        if (key.endsWith('missingCount')) expect(Number(question.answer)).toBe(total - v.part1!.count);
        else expect(question.answer).toBe(`${other.shape}:${other.count}`);
      }
      if (level === 'basic') expect(key.endsWith('wholeOf')).toBe(true);
    });
  });

  it('scattered counting to 20: the answer is the number of drawn shapes of the asked kind, none overlap', () => {
    each(countScatteredBuilder, (question, level) => {
      const v = visual(question, 'scatter');
      const counted = v.target ? v.points.filter((point) => point.shape === v.target).length : v.points.length;
      expect(Number(question.answer)).toBe(counted);
      expect(v.points.length).toBeLessThanOrEqual(20);
      if (level === 'hard') expect(v.target).not.toBeNull();
      for (let i = 0; i < v.points.length; i += 1) {
        for (let j = i + 1; j < v.points.length; j += 1) expect(dist(v.points[i].at, v.points[j].at)).toBeGreaterThan(30);
      }
    });
  });

  it('tap-to-mark accepts the asked amount only, and there are enough shapes to mark', () => {
    each(tapCountBuilder, (question, level) => {
      const v = visual(question, 'scatter');
      const goal = Number(question.answer);
      expect(v.select).toBe(true);
      expect(v.goal).toBe(goal);
      expect(v.points.length).toBeGreaterThan(goal);
      expect(question.grade!(String(goal))).toBe(true);
      expect(question.grade!(String(goal - 1))).toBe(false);
      expect(question.grade!(String(goal + 1))).toBe(false);
      expect(goal).toBeGreaterThanOrEqual(level === 'basic' ? 3 : level === 'intermediate' ? 11 : 15);
      expect(goal).toBeLessThanOrEqual(level === 'basic' ? 10 : level === 'intermediate' ? 16 : 20);
    });
  });

  it('scatter positions are distinct and inside the picture', () => {
    const points = scatterPoints(seededRandom(3), 24);
    expect(new Set(points.map((p) => `${p.x},${p.y}`)).size).toBe(24);
    for (const p of points) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(340);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(230);
    }
  });
});

describe('build-it tasks', () => {
  it('ten-frames: only the filled-first layout is accepted', () => {
    each(tenFrameBuilder, (question, level) => {
      const v = visual(question, 'frames');
      const total = Number(question.payload!.promptParams?.n);
      expect(question.answer).toBe(frameAnswer(total));
      expect(question.grade!(question.answer)).toBe(true);
      if (total > 10) {
        expect(question.grade!(`9,${total - 9}`)).toBe(false);
        expect(question.grade!(`10,${total - 10 + 1}`)).toBe(false);
        expect(v.frames).toBe(2);
      } else {
        expect(question.grade!(`${total},0`)).toBe(true);
        expect(question.grade!(`${total + 1},0`)).toBe(false);
      }
      if (level === 'basic') expect(total).toBeLessThanOrEqual(10);
      if (level === 'intermediate') expect(total).toBeGreaterThan(10);
      if (level === 'hard') expect(question.payload!.math).toMatch(/^\d \+ \d$/);
    });
    expect(frameAnswer(7)).toBe('7,0');
    expect(frameAnswer(14)).toBe('10,4');
  });

  it('make ten: the first frame must hold ten and the rest stays in the second', () => {
    each(makeTenBuilder, (question) => {
      const v = visual(question, 'frames');
      const [a, b] = v.start;
      expect(a + b).toBeGreaterThan(10);
      expect(a).toBeLessThan(10);
      expect(b).toBeLessThanOrEqual(9);
      expect(question.answer).toBe(`10,${a + b - 10}`);
      expect(question.grade!(question.answer)).toBe(true);
      expect(question.grade!(`${a},${b}`)).toBe(false);
      expect(parsePair(question.answer)).toEqual([10, a + b - 10]);
    });
  });

  it('quick drawing: the right drawing stands for the number, the others do not', () => {
    each(quickDrawBuilder, (question, level) => {
      const answer = parseDrawing(question.answer)!;
      const math = question.payload!.math!;
      if (level === 'hard') {
        const [first, second] = math.split(' + ').map(Number);
        expect(answer).toEqual({ rects: 1, dots: first - 10, more: second });
        for (const option of question.options.filter((o) => o !== question.answer)) {
          const drawing = parseDrawing(option)!;
          expect(`${drawing.rects}:${drawing.dots}:${drawing.more}`).not.toBe(`${answer.rects}:${answer.dots}:${answer.more}`);
        }
      } else {
        expect(drawingValue(answer)).toBe(Number(math));
        for (const option of question.options.filter((o) => o !== question.answer)) expect(drawingValue(parseDrawing(option)!)).not.toBe(Number(math));
        expect(Number(math)).toBeGreaterThanOrEqual(11);
        expect(Number(math)).toBeLessThanOrEqual(level === 'basic' ? 19 : 20);
      }
      expect(question.options).toHaveLength(4);
    });
    expect(parseDrawing('x')).toBeNull();
  });
});

describe('time and table', () => {
  it('clock tapping: the answer is the number the hand points to', () => {
    each(clockSetBuilder, (question, level) => {
      const v = visual(question, 'clockSet');
      if (level === 'hard') {
        expect(v.ask).toBe('minute');
        expect(question.answer).toBe(v.minute === 30 ? '6' : '12');
      } else {
        expect(v.ask).toBe('hour');
        expect(question.answer).toBe(String(v.hour));
        expect(v.hour).toBeLessThanOrEqual(level === 'basic' ? 6 : 12);
      }
      expect(question.payload!.response).toBe('clockTap');
    });
  });

  it('hours passed and before / on time / after', () => {
    expect(addHours(11, 3)).toBe(2);
    expect(addHours(12, 1)).toBe(1);
    expect(addHours(1, -1)).toBe(12);
    let events = 0;
    each(durationBuilder, (question, level) => {
      const v = visual(question, 'clockPair');
      if (v.labelled === 'event') {
        events += 1;
        expect(level).not.toBe('basic');
        const expected = v.second.hour === v.first.hour ? 'ontime' : v.second.hour === addHours(v.first.hour, 1) ? 'after' : 'before';
        expect(question.answer).toBe(expected);
      } else {
        expect(addHours(v.first.hour, Number(question.answer))).toBe(v.second.hour);
        expect(Number(question.answer)).toBeLessThanOrEqual(level === 'basic' ? 3 : level === 'intermediate' ? 5 : 6);
        if (level === 'basic') expect(v.second.hour).toBeGreaterThan(v.first.hour);
      }
    });
    expect(events).toBeGreaterThan(0);
  });

  it('days of the week wrap around Saturday and Sunday', () => {
    each(daysBuilder, (question, level) => {
      const day = Number(/d(\d)$/.exec(question.payload!.promptParams!.day as string)![1]);
      const key = question.payload!.promptKey;
      const shift = (key.includes('After') ? 1 : -1) * (key.endsWith('2') ? 2 : 1);
      expect(question.answer).toBe(`d${(((day + shift) % 7) + 7) % 7}`);
      if (level === 'basic') expect(shift).toBe(1);
      if (level === 'hard') expect(Math.abs(shift)).toBe(2);
    });
    const saturday = daysBuilder({ difficultyId: 'basic', count: 200 }, seededRandom(1)).find((q) => q.payload!.promptParams!.day === 'i18n:grade1Books.words.d6');
    expect(saturday?.answer).toBe('d0');
  });

  it('months wrap around December and January', () => {
    each(monthsBuilder, (question) => {
      const key = question.payload!.promptKey;
      if (key.endsWith('monthBetween')) {
        const a = Number(/\.m(\d+)$/.exec(question.payload!.promptParams!.a as string)![1]);
        expect(question.answer).toBe(`m${(a + 1) % 12}`);
      } else {
        const month = Number((question.payload!.promptParams!.month as string).replace(/.*\.m/, ''));
        expect(question.answer).toBe(`m${(month + (key.endsWith('monthAfter') ? 1 : 11)) % 12}`);
      }
    });
    const december = monthsBuilder({ difficultyId: 'basic', count: 300 }, seededRandom(2)).find((q) => q.payload!.promptParams!.month === 'i18n:grade1Books.words.m11');
    expect(december?.answer).toBe('m0');
  });

  it('table reading: number, most/least and total follow the drawn rows', () => {
    each(tableBuilder, (question, level) => {
      const v = visual(question, 'table');
      const rows = v.rows;
      expect(new Set(rows.map((row) => row.shape)).size).toBe(3);
      if (level === 'basic') {
        expect(v.show).toBe('number');
        expect(Number(question.answer)).toBe(rows[v.focus!].count);
      } else if (level === 'intermediate') {
        expect(v.show).toBe('tally');
        expect(new Set(rows.map((row) => row.count)).size).toBe(3);
        const most = question.payload!.promptKey.endsWith('tableMost');
        const sorted = [...rows].sort((x, y) => y.count - x.count);
        expect(question.answer).toBe((most ? sorted[0] : sorted[2]).shape);
      } else {
        expect(Number(question.answer)).toBe(rows.reduce((sum, row) => sum + row.count, 0));
      }
    });
  });
});

/**
 * Perimeter and area of rectangles together (G4G-04): a fixed area has many perimeters, a fixed perimeter
 * many areas; build and compare, find all rectangles and the extremes among bounded whole-number options,
 * decide whether the information fixes the area or the perimeter, and draw rectangles under one or two rules.
 * Rectangles are listed from the engine (`rectanglesWithArea`, `rectanglesWithPerimeter`) and a turned
 * rectangle is the same rectangle.
 */
import type { ChoiceOption, Geo4Family, Geo4Question } from '../../question';
import { encodePlan, rectanglesWithArea, rectanglesWithPerimeter, type Dims, type Rect } from '../../../geometry/grid';
import { countQuestion, figureChoice, int, k, lengthUnit, pick, rectsEvaluator, rectsQuestion, shuffled, slotsWithRules, unitText } from './common';

const text = ({ a, b }: Dims): string => `${a} × ${b}`;
const perimeterOf = ({ a, b }: Dims): number => 2 * (a + b);
const areaOf = ({ a, b }: Dims): number => a * b;
const table = (dims: readonly Dims[], value: (d: Dims) => number): string => dims.map((d) => `${text(d)} → ${value(d)}`).join(', ');
const fitsBoard = (d: Dims, cols: number, rows: number): boolean => (d.a <= cols && d.b <= rows) || (d.b <= cols && d.a <= rows);
const place = (d: Dims, cols: number): Rect => (d.b <= cols ? { c: 0, r: 0, w: d.b, h: d.a } : { c: 0, r: 0, w: d.a, h: d.b });

// ------------------------------------------------------------------ build rectangles with a fixed area / perimeter

const AREAS = [12, 16, 18, 20, 24, 30, 36];
const PERIMETERS = [12, 16, 18, 20, 24, 28];

const drawFixed: Geo4Family = {
  family: 'drawFixed',
  skill: 'Draw rectangles on a board with a fixed area (compare their perimeters) or a fixed perimeter (compare their areas): two different ones, the least perimeter, the greatest area.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const cols = difficulty === 'basic' ? 8 : 10;
    const rows = difficulty === 'basic' ? 6 : 8;
    const byArea = r() < 0.5;
    const goal = difficulty === 'basic' ? 'two' : pick(r, ['two', 'extreme'] as const);
    const values = byArea ? AREAS : PERIMETERS;
    const options = shuffled(r, values).find((v) => (byArea ? rectanglesWithArea(v) : rectanglesWithPerimeter(v)).filter((d) => fitsBoard(d, cols, rows)).length >= 2) ?? (byArea ? 12 : 16);
    const feasible = (byArea ? rectanglesWithArea(options) : rectanglesWithPerimeter(options)).filter((d) => fitsBoard(d, cols, rows));
    const measure = byArea ? perimeterOf : areaOf;
    const bestValue = byArea ? Math.min(...feasible.map(measure)) : Math.max(...feasible.map(measure));
    const rule = { key: k(byArea ? 'rule.area' : 'rule.perimeter'), params: { n: options, unit: unitText(byArea ? 'cm2' : 'cm') } };
    const extreme = goal === 'extreme';
    const slotIds = extreme ? ['p1'] : ['p1', 'p2'];
    const accept = (rect: Rect) => {
      const d: Dims = { a: Math.min(rect.w, rect.h), b: Math.max(rect.w, rect.h) };
      const ok = byArea ? areaOf(d) === options : perimeterOf(d) === options;
      if (!ok) return { ok: false, reason: byArea ? 'area' : 'perimeter' };
      if (extreme && measure(d) !== bestValue) return { ok: false, reason: byArea ? 'notLeast' : 'notGreatest' };
      return { ok: true };
    };
    const solutionDims = extreme ? feasible.filter((d) => measure(d) === bestValue)[0] : feasible[0];
    const second = feasible.find((d) => text(d) !== text(solutionDims)) ?? feasible[0];
    const plan = extreme ? { p1: place(solutionDims, cols) } : { p1: place(solutionDims, cols), p2: place(second, cols) };
    const params = (rects: Rect[]) => ({
      n: options,
      list: rects.map((rect) => `${rect.w} × ${rect.h}: ${byArea ? 2 * (rect.w + rect.h) : rect.w * rect.h}`).join(', '),
    });
    return rectsQuestion({
      id,
      family: 'drawFixed',
      difficulty,
      promptKey: k(`q.drawFixed.${byArea ? 'area' : 'perimeter'}.${extreme ? 'extreme' : 'two'}`),
      promptParams: { n: options, unit: unitText(byArea ? 'cm2' : 'cm') },
      noteKey: k(extreme ? 'note.drawExtreme' : 'note.drawTwo'),
      response: { type: 'rects', cols, rows, slots: slotsWithRules(slotIds.length, [rule]), unit: unitText('cm2'), showPerimeter: true },
      evaluate: rectsEvaluator(slotIds, accept, { distinct: !extreme, okKey: k(`fb.drawFixed.${byArea ? 'area' : 'perimeter'}.${extreme ? 'extreme' : 'two'}`), params }),
      solution: encodePlan(plan),
      answerText: String(options),
    });
  },
};

// ------------------------------------------------------------------ choose among rectangles of the same area / perimeter

const pickOptions = (r: () => number, all: Dims[], n: number): Dims[] => shuffled(r, all).slice(0, n);

const fixedCompare: Geo4Family = {
  family: 'fixedCompare',
  skill: 'Among rectangles with the same area choose the least or greatest perimeter; among rectangles with the same perimeter choose the least or greatest area.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const byArea = r() < 0.5;
    const most = r() < 0.5;
    const value = byArea ? pick(r, AREAS.filter((a) => rectanglesWithArea(a).length >= 3)) : pick(r, PERIMETERS.filter((p) => rectanglesWithPerimeter(p).length >= 3));
    const all = byArea ? rectanglesWithArea(value) : rectanglesWithPerimeter(value);
    const chosen = pickOptions(r, all, difficulty === 'basic' ? 3 : Math.min(4, all.length));
    const measure = byArea ? perimeterOf : areaOf;
    const ranked = [...chosen].sort((x, y) => (most ? measure(y) - measure(x) : measure(x) - measure(y)));
    const best = ranked[0];
    const options: ChoiceOption[] = chosen.map((d) => ({ id: text(d), label: text(d) }));
    return figureChoice({
      id,
      family: 'fixedCompare',
      difficulty,
      promptKey: k(`q.fixedCompare.${byArea ? 'area' : 'perimeter'}.${most ? 'most' : 'least'}`),
      promptParams: { n: value },
      options,
      correctId: text(best),
      columns: 2,
      explain: () => ({
        messageKey: k(`fb.fixedCompare.${byArea ? 'area' : 'perimeter'}`),
        messageParams: { n: value, list: table([...chosen].sort((x, y) => x.a - y.a), measure), best: text(best), value: measure(best) },
      }),
    });
  },
};

// ------------------------------------------------------------------ how many rectangles, extremes among bounded options

const howManyRects: Geo4Family = {
  family: 'howManyRects',
  skill: 'Count all the rectangles with whole-number sides that have a given area or perimeter (a turned rectangle is the same rectangle).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const byArea = r() < 0.5;
    const value = byArea ? pick(r, difficulty === 'intermediate' ? [8, 12, 16, 18, 20] : [24, 30, 36, 48]) : pick(r, difficulty === 'intermediate' ? [10, 12, 16, 18] : [20, 24, 28, 30]);
    const all = byArea ? rectanglesWithArea(value) : rectanglesWithPerimeter(value);
    const double = all.reduce((sum, d) => sum + (d.a === d.b ? 1 : 2), 0);
    const params = { n: value, count: all.length, list: all.map(text).join(', '), turned: double };
    return countQuestion({
      id,
      family: 'howManyRects',
      difficulty,
      promptKey: k(`q.howMany.${byArea ? 'area' : 'perimeter'}`),
      promptParams: { n: value },
      noteKey: k('note.turned'),
      answer: all.length,
      feedbackKey: k(`fb.howMany.${byArea ? 'area' : 'perimeter'}`),
      feedbackParams: params,
      mistakes: double === all.length ? [] : [{ value: double, key: k('fb.howMany.turned'), params }],
    });
  },
};

const extremum: Geo4Family = {
  family: 'extremum',
  skill: 'Find the greatest area for a given fence, the least fence for a given area, or an extreme among options bounded by a largest side (whole numbers).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len, area } = lengthUnit(r);
    const variant = difficulty === 'intermediate' ? pick(r, ['maxArea', 'minFence'] as const) : pick(r, ['maxArea', 'minFence', 'boundedMax', 'boundedMin'] as const);
    if (variant === 'maxArea' || variant === 'minFence') {
      const value = variant === 'maxArea' ? pick(r, [12, 16, 20, 22, 26, 30]) : pick(r, [16, 24, 30, 36, 40, 48]);
      const all = variant === 'maxArea' ? rectanglesWithPerimeter(value) : rectanglesWithArea(value);
      const answer = variant === 'maxArea' ? Math.max(...all.map(areaOf)) : Math.min(...all.map(perimeterOf));
      const best = all.find((d) => (variant === 'maxArea' ? areaOf(d) : perimeterOf(d)) === answer)!;
      return countQuestion({
        id,
        family: 'extremum',
        difficulty,
        promptKey: k(`q.extremum.${variant}`),
        promptParams: { n: value, len: unitText(len), area: unitText(area) },
        answer,
        unit: variant === 'maxArea' ? area : len,
        feedbackKey: k(`fb.extremum.${variant}`),
        feedbackParams: { n: value, list: table(all, variant === 'maxArea' ? areaOf : perimeterOf), best: text(best), answer },
      });
    }
    // bounded: the sides may not exceed `bound`, so the extremes are taken among the options that obey it
    for (let attempt = 0; ; attempt += 1) {
      const value = pick(r, variant === 'boundedMax' ? [24, 36, 48] : [24, 36, 48]);
      const bound = int(r, 4, 9);
      const all = rectanglesWithArea(value, bound);
      if (all.length < 2 && attempt < 200) continue;
      if (all.length === 0) continue;
      const measure = variant === 'boundedMax' ? Math.max(...all.map(perimeterOf)) : Math.min(...all.map(perimeterOf));
      const best = all.find((d) => perimeterOf(d) === measure)!;
      return countQuestion({
        id,
        family: 'extremum',
        difficulty,
        promptKey: k(`q.extremum.${variant}`),
        promptParams: { n: value, bound, len: unitText(len), area: unitText(area) },
        answer: measure,
        unit: len,
        feedbackKey: k(`fb.extremum.${variant}`),
        feedbackParams: { n: value, bound, list: table(all, perimeterOf), best: text(best), answer: measure },
      });
    }
  },
};

// ------------------------------------------------------------------ does the information fix the area / the perimeter?

type Givens = 'rectP' | 'rectA' | 'squareP' | 'squareA' | 'rectPside' | 'rectAside';
const LIMIT = 60;

/** Every whole-number rectangle (turned ones counted once) that fits the given information, and what is asked of it. */
export function consistentRectangles(givens: Givens, value: number, side?: number): Dims[] {
  const out: Dims[] = [];
  for (let a = 1; a <= LIMIT; a += 1) {
    for (let b = a; b <= LIMIT; b += 1) {
      const d = { a, b };
      const fits =
        givens === 'rectP' ? perimeterOf(d) === value
        : givens === 'rectA' ? areaOf(d) === value
        : givens === 'squareP' ? a === b && perimeterOf(d) === value
        : givens === 'squareA' ? a === b && areaOf(d) === value
        : givens === 'rectPside' ? perimeterOf(d) === value && (a === side || b === side)
        : areaOf(d) === value && (a === side || b === side);
      if (fits) out.push(d);
    }
  }
  return out;
}

export const asksArea = (givens: Givens): boolean => givens === 'rectP' || givens === 'squareP' || givens === 'rectPside';

const determined: Geo4Family = {
  family: 'determined',
  skill: 'Does the information fix the area (or the perimeter)? A rectangle needs more than its perimeter to fix its area; a square does not.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const givens = pick(r, difficulty === 'intermediate' ? (['rectP', 'rectA', 'squareP', 'squareA'] as Givens[]) : (['rectP', 'rectA', 'squareP', 'squareA', 'rectPside', 'rectAside'] as Givens[]));
    let value: number;
    let side: number | undefined;
    if (givens === 'squareP') value = 4 * int(r, 3, 12);
    else if (givens === 'squareA') value = int(r, 3, 12) ** 2;
    else if (givens === 'rectP') value = pick(r, [12, 16, 20, 24, 28]);
    else if (givens === 'rectA') value = pick(r, [12, 16, 18, 24, 30, 36]);
    else if (givens === 'rectPside') {
      value = pick(r, [20, 24, 28]);
      side = int(r, 2, 8);
    } else {
      value = pick(r, [12, 18, 24, 36]);
      side = pick(r, rectanglesWithArea(value).map((d) => d.a).filter((a) => a >= 2));
    }
    const candidates = consistentRectangles(givens, value, side);
    const target = asksArea(givens) ? areaOf : perimeterOf;
    const values = [...new Set(candidates.map(target))];
    const unique = values.length === 1;
    const [x, y] = [candidates[0], candidates[candidates.length - 1]];
    const detail = candidates.length > 0 ? { a1: x.a, b1: x.b, v1: target(x), a2: y.a, b2: y.b, v2: target(y), value: values[0], count: candidates.length } : { a1: 0, b1: 0, v1: 0, a2: 0, b2: 0, v2: 0, value: 0, count: 0 };
    return figureChoice({
      id,
      family: 'determined',
      difficulty,
      promptKey: k(`q.det.${givens}`),
      promptParams: { n: value, side: side ?? 0, len: unitText('cm'), area: unitText('cm2') },
      noteKey: k('note.wholeNumbers'),
      options: [
        { id: 'yes', labelKey: k('opt.yesDetermined') },
        { id: 'no', labelKey: k('opt.noDetermined') },
      ],
      correctId: unique ? 'yes' : 'no',
      columns: 2,
      explain: () => ({ messageKey: k(unique ? `fb.det.yes.${asksArea(givens) ? 'area' : 'perimeter'}` : `fb.det.no.${asksArea(givens) ? 'area' : 'perimeter'}`), messageParams: { ...detail, n: value, side: side ?? 0 } }),
    });
  },
};

const squareFrom: Geo4Family = {
  family: 'squareFrom',
  skill: 'A square is fixed by its perimeter or its area: side = perimeter / 4, area = side x side; square perimeter 28 gives area 49.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len, area } = lengthUnit(r);
    const s = difficulty === 'intermediate' ? int(r, 3, 9) : int(r, 6, 15);
    const fromPerimeter = r() < 0.5;
    const params = { s, p: 4 * s, area: s * s, len: unitText(len), unit: unitText(area) };
    return countQuestion({
      id,
      family: 'squareFrom',
      difficulty,
      promptKey: k(fromPerimeter ? 'q.squareFromP' : 'q.squareFromA'),
      promptParams: { n: fromPerimeter ? 4 * s : s * s, len: unitText(len), unit: unitText(area) },
      answer: fromPerimeter ? s * s : 4 * s,
      unit: fromPerimeter ? area : len,
      feedbackKey: k(fromPerimeter ? 'fb.squareFromP' : 'fb.squareFromA'),
      feedbackParams: params,
      mistakes: fromPerimeter
        ? [{ value: s, key: k('fb.stoppedAtSide'), params }, { value: (4 * s) / 2, key: k('fb.divTwoSquare'), params }]
        : [{ value: s, key: k('fb.stoppedAtSide'), params }, { value: 2 * s, key: k('fb.twoSides'), params }],
    });
  },
};

// ------------------------------------------------------------------ draw a rectangle that satisfies both rules

const drawBoth: Geo4Family = {
  family: 'drawBoth',
  skill: 'Draw a rectangle with a given area AND a given perimeter (or perimeter and one side); it exists only if the numbers fit.',
  difficulties: ['intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const cols = 10;
    const rows = 8;
    const a = int(r, 2, 6);
    const b = int(r, a + 1, difficulty === 'intermediate' ? 8 : 9);
    const dims: Dims = { a, b };
    const withSide = difficulty === 'advanced' && r() < 0.5;
    const area = areaOf(dims);
    const perimeter = perimeterOf(dims);
    const rules: { key: string; params?: Record<string, string | number> }[] = withSide
      ? [{ key: k('rule.perimeter'), params: { n: perimeter, unit: unitText('cm') } }, { key: k('rule.side'), params: { n: a } }]
      : [{ key: k('rule.area'), params: { n: area, unit: unitText('cm2') } }, { key: k('rule.perimeter'), params: { n: perimeter, unit: unitText('cm') } }];
    const accept = (rect: Rect) => {
      const d: Dims = { a: Math.min(rect.w, rect.h), b: Math.max(rect.w, rect.h) };
      if (withSide) {
        if (perimeterOf(d) !== perimeter) return { ok: false, reason: 'perimeter' };
        return d.a === a || d.b === a ? { ok: true } : { ok: false, reason: 'side' };
      }
      if (areaOf(d) !== area) return { ok: false, reason: perimeterOf(d) === perimeter ? 'area' : 'both' };
      return perimeterOf(d) === perimeter ? { ok: true } : { ok: false, reason: 'perimeter' };
    };
    return rectsQuestion({
      id,
      family: 'drawBoth',
      difficulty,
      promptKey: k(withSide ? 'q.drawBothSide' : 'q.drawBoth'),
      promptParams: { area, p: perimeter, side: a, unit: unitText('cm2'), len: unitText('cm') },
      noteKey: k('note.drawBoth'),
      response: { type: 'rects', cols, rows, slots: slotsWithRules(1, rules), unit: unitText('cm2'), showPerimeter: true },
      evaluate: rectsEvaluator(['p1'], accept, { okKey: k('fb.drawBoth.ok'), params: ([rect]) => ({ w: rect.w, h: rect.h, area: rect.w * rect.h, p: 2 * (rect.w + rect.h) }) }),
      solution: encodePlan({ p1: place(dims, cols) }),
      answerText: `${a} × ${b}`,
    });
  },
};

export const RECTANGLE_FAMILIES: Geo4Family[] = [drawFixed, fixedCompare, howManyRects, extremum, determined, squareFrom, drawBoth];

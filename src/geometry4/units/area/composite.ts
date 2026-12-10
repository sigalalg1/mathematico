/**
 * Composite rectilinear shapes (L, U, T, step), partitions into rectangles (any valid partition is
 * accepted), subtracting a cut-out, equal-area parts, drawing rectangles of a given area, and
 * strips around a rectangle. The Grade 7 composite generator (`compositeShape`) supplies the
 * advanced shapes; the grid engine turns them into cells and checks every partition.
 */
import type { Evaluation, Geo4Difficulty, Geo4Family, Geo4Question, Mark, RectSlot } from '../../question';
import {
  boundingBox,
  cellKey,
  enumeratePartitions,
  fewestRectangles,
  decodePlan,
  encodePlan,
  normalizeCells,
  parseCellKey,
  rectArea,
  rectKeys,
  unionOfRects,
  verifyPartition,
  type CellSet,
  type Rect,
} from '../../../geometry/grid';
import { cellsOfPolygon, sideLengthTexts } from '../../../geometry/grid';
import { compositeShape, type CompositeKind } from '../../../signedNumbers/area/areaModel';
import { countQuestion, int, k, makeFigure, marksFor, pick, rectDims, rectsQuestion, unitText, type Rand } from './common';
import { stripArea } from './facts';

/** Random mirror / turn of a region (the shape stays the same, its sides change direction). */
function orientCells(r: Rand, cells: CellSet): Set<string> {
  let out = new Set(cells);
  if (r() < 0.5) {
    const box = boundingBox(out)!;
    out = new Set([...out].map((key) => cellKey(box.c + box.w - 1 - (parseCellKey(key).c - box.c), parseCellKey(key).r)));
  }
  if (r() < 0.5) {
    const box = boundingBox(out)!;
    out = new Set([...out].map((key) => cellKey(parseCellKey(key).c, box.r + box.h - 1 - (parseCellKey(key).r - box.r))));
  }
  if (r() < 0.5) out = new Set([...out].map((key) => cellKey(parseCellKey(key).r, parseCellKey(key).c)));
  return normalizeCells(out);
}

/** A small L made of a wide bar and a narrower bar below it. */
export function lShapeRects(r: Rand, difficulty: Geo4Difficulty): [Rect, Rect] {
  const wide = difficulty === 'basic' ? int(r, 3, 6) : int(r, 5, 9);
  const barH = int(r, 2, 3);
  const narrow = int(r, 2, wide - 2);
  const narrowH = int(r, 2, 4);
  return [
    { c: 0, r: 0, w: wide, h: barH },
    { c: 0, r: barH, w: narrow, h: narrowH },
  ];
}

const KINDS: CompositeKind[] = ['L', 'T', 'U', 'step'];

/** An advanced composite region from the shared Grade 7 generator, cross-checked against the grid. */
export function g7Region(r: Rand): Set<string> {
  const shape = compositeShape(r, pick(r, KINDS));
  const cells = cellsOfPolygon(shape.pts);
  if (cells.size !== shape.area) throw new Error(`composite ${shape.kind}: grid area ${cells.size} differs from model area ${shape.area}`);
  return cells;
}

// ------------------------------------------------------------------ add the parts

const compositeAdd: Geo4Family = {
  family: 'compositeAdd',
  skill: 'Area of an L, U, T or step shape (right angles): split it into rectangles and add the areas.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const advanced = difficulty === 'advanced';
    if (!advanced) {
      const [top, bottom] = lShapeRects(r, difficulty);
      const cells = orientCells(r, unionOfRects([top, bottom]));
      const total = cells.size;
      return countQuestion({
        id,
        family: 'compositeAdd',
        difficulty,
        promptKey: k('q.compositeAdd'),
        promptParams: { unit: unitText('cm2') },
        noteKey: k('note.compositeAdd'),
        figure: makeFigure([{ tone: 'shape', cells: [...cells], units: false }], sideLengthTexts(cells)),
        answer: total,
        unit: 'cm2',
        feedbackKey: k('fb.compositeAdd'),
        feedbackParams: { a: rectArea(top), b: rectArea(bottom), area: total, unit: unitText('cm2') },
      });
    }
    const cells = g7Region(r);
    const parts = enumeratePartitions(cells, fewestRectangles(cells) ?? 3, 1)[0] ?? [];
    return countQuestion({
      id,
      family: 'compositeAdd',
      difficulty,
      promptKey: k('q.compositeAdd'),
      promptParams: { unit: unitText('cm2') },
      noteKey: k('note.compositeAddHard'),
      figure: makeFigure([{ tone: 'shape', cells: [...cells], units: false }], sideLengthTexts(cells)),
      answer: cells.size,
      unit: 'cm2',
      feedbackKey: k('fb.compositeAddMany'),
      feedbackParams: { sum: parts.map((p) => rectArea(p)).join(' + '), area: cells.size, unit: unitText('cm2') },
    });
  },
};

// ------------------------------------------------------------------ subtract the cut-out

const compositeSubtract: Geo4Family = {
  family: 'compositeSubtract',
  skill: 'Area of a shape with a rectangular piece cut away: whole rectangle minus the cut-out.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const advanced = difficulty === 'advanced';
    const W = advanced ? int(r, 7, 12) : int(r, 5, 9);
    const H = advanced ? int(r, 5, 8) : int(r, 4, 6);
    const cw = int(r, 2, advanced ? W - 3 : W - 2);
    const ch = int(r, 2, H - 2);
    // a window (hole in the middle) is harder than a notch at a corner
    const hole = advanced && r() < 0.5 && W - cw >= 2 && H - ch >= 2;
    const cut: Rect = hole
      ? { c: int(r, 1, W - cw - 1), r: int(r, 1, H - ch - 1), w: cw, h: ch }
      : { c: pick(r, [0, W - cw]), r: pick(r, [0, H - ch]), w: cw, h: ch };
    const whole: Rect = { c: 0, r: 0, w: W, h: H };
    const cutKeys = new Set(rectKeys(cut));
    const remaining = rectKeys(whole).filter((key) => !cutKeys.has(key));
    return countQuestion({
      id,
      family: 'compositeSubtract',
      difficulty,
      promptKey: k(hole ? 'q.subtractHole' : 'q.subtractNotch'),
      promptParams: { unit: unitText('cm2') },
      noteKey: k('note.subtract'),
      figure: makeFigure(
        [
          { tone: 'shape', cells: remaining, units: false },
          { tone: 'cut', cells: [...cutKeys], units: false },
        ],
        [...rectDims(whole), { x: cut.c + cut.w / 2, y: cut.r + cut.h / 2, text: `${cut.w} × ${cut.h}`, tone: 'dim' }],
      ),
      answer: remaining.length,
      unit: 'cm2',
      feedbackKey: k('fb.subtract'),
      feedbackParams: { whole: W * H, cut: cut.w * cut.h, area: remaining.length, unit: unitText('cm2') },
    });
  },
};

// ------------------------------------------------------------------ partitions (any valid way)

const partSlots = (n: number): RectSlot[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }));

interface PartitionTask {
  target: CellSet;
  parts: number;
  /** When set, every part must have this exact area. */
  equalParts: boolean;
}

/** Judges a set of drawn rectangles against a partition task by the engine; never compares with a stored answer. */
export function partitionEvaluator(task: PartitionTask, slotIds: string[]) {
  return (value: string): Evaluation => {
    const plan = decodePlan(value, slotIds);
    const ids = Object.keys(plan);
    const rects = ids.map((id) => plan[id]!);
    const wrong = (messageKey: string, messageParams?: Record<string, string | number>, marks?: Record<string, Mark>): Evaluation => ({ correct: false, messageKey, messageParams, marks });
    if (rects.length === 0) return wrong(k('fb.part.none'), { n: task.parts });
    const check = verifyPartition(task.target, rects);
    if (check.problem === 'outside') return wrong(k('fb.part.outside'), { n: check.outside.length }, marksFor(ids, 'wrong'));
    if (check.problem === 'overlap') {
      const overlapping = new Set(check.overlapping);
      const bad = ids.filter((id) => rectKeys(plan[id]!).some((key) => overlapping.has(key)));
      return wrong(k('fb.part.overlap'), { n: check.overlapping.length }, marksFor(bad, 'wrong'));
    }
    if (check.problem === 'gap') return wrong(k('fb.part.gap'), { n: check.uncovered.length, area: task.target.size });
    if (rects.length !== task.parts) return wrong(k('fb.part.count'), { n: task.parts, used: rects.length });
    if (task.equalParts && new Set(check.areas).size !== 1) return wrong(k('fb.part.unequal'), { areas: check.areas.join(', '), n: task.parts });
    return { correct: true, messageKey: k(task.equalParts ? 'fb.part.okEqual' : 'fb.part.ok'), messageParams: { n: task.parts, sum: check.areas.join(' + '), area: task.target.size, each: check.areas[0] }, marks: marksFor(ids, 'correct') };
  };
}

function partitionQuestion(args: { id: string; family: string; difficulty: Geo4Difficulty; promptKey: string; noteKey: string; target: CellSet; parts: number; equalParts: boolean; solution: Rect[]; params?: Record<string, string | number> }): Geo4Question {
  const box = boundingBox(args.target)!;
  const slots = partSlots(args.parts);
  const slotIds = slots.map((s) => s.id);
  const plan = Object.fromEntries(args.solution.map((rect, i) => [slotIds[i], rect]));
  return rectsQuestion({
    id: args.id,
    family: args.family,
    difficulty: args.difficulty,
    promptKey: args.promptKey,
    promptParams: { n: args.parts, area: args.target.size, ...args.params },
    noteKey: args.noteKey,
    response: { type: 'rects', cols: box.c + box.w, rows: box.r + box.h, target: [...args.target], slots, unit: unitText('cm2') },
    evaluate: partitionEvaluator({ target: args.target, parts: args.parts, equalParts: args.equalParts }, slotIds),
    solution: encodePlan(plan),
    answerText: String(args.parts),
  });
}

const partitionShape: Geo4Family = {
  family: 'partitionShape',
  skill: 'Cut an L, U, T or step shape into rectangles that cover it exactly; any valid cut is accepted.',
  difficulties: ['intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const cells =
      difficulty === 'advanced' ? g7Region(r) : orientCells(r, unionOfRects(lShapeRects(r, difficulty)));
    const parts = fewestRectangles(cells) ?? 3;
    const solution = enumeratePartitions(cells, parts, 1)[0];
    return partitionQuestion({ id, family: 'partitionShape', difficulty, promptKey: k('q.partition'), noteKey: k('note.partition'), target: cells, parts, equalParts: false, solution });
  },
};

/** Whole-number rectangles of equal area that make an L: a wide bar and a narrow bar below it. */
function equalL(r: Rand): [Rect, Rect] | null {
  for (let tries = 0; tries < 400; tries += 1) {
    const wide = int(r, 4, 9);
    const barH = int(r, 1, 3);
    const narrow = int(r, 2, wide - 2);
    const area = wide * barH;
    if (area % narrow !== 0) continue;
    const narrowH = area / narrow;
    if (narrowH < 2 || narrowH > 6) continue;
    return [
      { c: 0, r: 0, w: wide, h: barH },
      { c: 0, r: barH, w: narrow, h: narrowH },
    ];
  }
  return null;
}

const equalPartition: Geo4Family = {
  family: 'equalPartition',
  skill: 'Cut a shape into parts of equal area (rectangles), including an L-shape and three equal parts.',
  difficulties: ['intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const advanced = difficulty === 'advanced';
    if (advanced && r() < 0.5) {
      const pair = equalL(r);
      if (pair) {
        const cells = orientCells(r, unionOfRects(pair));
        // find an equal split of the (possibly turned) region by search: it exists because the region was built from two equal rectangles
        const split = enumeratePartitions(cells, 2, 500).find((p) => p.length === 2 && rectArea(p[0]) === rectArea(p[1]));
        if (split) return partitionQuestion({ id, family: 'equalPartition', difficulty, promptKey: k('q.equalPartition'), noteKey: k('note.equalPartition'), target: cells, parts: 2, equalParts: true, solution: split });
      }
    }
    const threeWays = advanced && r() < 0.5;
    const n = threeWays ? 3 : 2;
    const W = threeWays ? 3 * int(r, 2, 4) : int(r, 2, 4) * 2;
    const H = int(r, 2, 5);
    const rect: Rect = { c: 0, r: 0, w: W, h: H };
    const cells = unionOfRects([rect]);
    const slice = W / n;
    const solution = Array.from({ length: n }, (_, i) => ({ c: i * slice, r: 0, w: slice, h: H }));
    return partitionQuestion({ id, family: 'equalPartition', difficulty, promptKey: k('q.equalPartition'), noteKey: k('note.equalPartition'), target: cells, parts: n, equalParts: true, solution });
  },
};

// ------------------------------------------------------------------ draw a rectangle with a given area

const DRAW_AREAS = [6, 8, 10, 12, 16, 18, 24];

function oneSlot(rules: RectSlot['rules']): RectSlot[] {
  return [{ id: 'p1', rules }];
}

const drawRect: Geo4Family = {
  family: 'drawRect',
  skill: 'Draw a rectangle on the grid with a given area (and a given side, or a square); several answers are correct.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const grid = difficulty === 'basic' ? { cols: 6, rows: 4 } : { cols: 9, rows: 6 };
    const common = { id, family: 'drawRect', difficulty };
    const respond = (rules: RectSlot['rules']) => ({ type: 'rects' as const, cols: grid.cols, rows: grid.rows, slots: oneSlot(rules), unit: unitText('cm2') });
    const grade = (accept: (rect: Rect) => boolean, okParams: (rect: Rect) => Record<string, string | number>) => (value: string): Evaluation => {
      const rect = decodePlan(value, ['p1']).p1;
      if (!rect) return { correct: false, messageKey: k('fb.draw.none') };
      const params = okParams(rect);
      if (accept(rect)) return { correct: true, messageKey: k('fb.draw.ok'), messageParams: params, marks: { p1: 'correct' } };
      return { correct: false, messageKey: k(rectArea(rect) === (params.area as number) ? 'fb.draw.wrongShape' : 'fb.draw.wrongArea'), messageParams: params, marks: { p1: 'wrong' } };
    };
    if (difficulty === 'basic') {
      const area = pick(r, DRAW_AREAS.filter((a) => a <= 12));
      const fits = (w: number, h: number) => w * h === area && w <= grid.cols && h <= grid.rows;
      let solution: Rect | null = null;
      for (let w = 1; w <= grid.cols && !solution; w += 1) for (let h = 1; h <= grid.rows; h += 1) if (fits(w, h) && w >= 2 && h >= 2) solution = { c: 0, r: 0, w, h };
      solution ??= { c: 0, r: 0, w: area / 2, h: 2 };
      return rectsQuestion({
        ...common,
        promptKey: k('q.drawArea'),
        promptParams: { area, unit: unitText('cm2') },
        noteKey: k('note.drawArea'),
        response: respond([{ key: k('rule.area'), params: { n: area, unit: unitText('cm2') } }]),
        evaluate: (value) => {
          const base = grade((rect) => rectArea(rect) === area, (rect) => ({ area, w: rect.w, h: rect.h, got: rectArea(rect), unit: unitText('cm2') }))(value);
          return base;
        },
        solution: encodePlan({ p1: solution }),
        answerText: String(area),
      });
    }
    if (difficulty === 'intermediate') {
      const side = int(r, 2, 5);
      const other = int(r, 2, 6);
      const area = side * other;
      return rectsQuestion({
        ...common,
        promptKey: k('q.drawAreaSide'),
        promptParams: { area, side, unit: unitText('cm2') },
        noteKey: k('note.drawAreaSide'),
        response: respond([
          { key: k('rule.area'), params: { n: area, unit: unitText('cm2') } },
          { key: k('rule.side'), params: { n: side } },
        ]),
        evaluate: grade((rect) => rectArea(rect) === area && (rect.w === side || rect.h === side), (rect) => ({ area, side, w: rect.w, h: rect.h, got: rectArea(rect), unit: unitText('cm2') })),
        solution: encodePlan({ p1: { c: 0, r: 0, w: other, h: side } }),
        answerText: String(area),
      });
    }
    const s = int(r, 3, 5);
    const area = s * s;
    return rectsQuestion({
      ...common,
      promptKey: k('q.drawSquare'),
      promptParams: { area, unit: unitText('cm2') },
      noteKey: k('note.drawSquare'),
      response: respond([
        { key: k('rule.area'), params: { n: area, unit: unitText('cm2') } },
        { key: k('rule.square'), params: {} },
      ]),
      evaluate: grade((rect) => rectArea(rect) === area && rect.w === rect.h, (rect) => ({ area, w: rect.w, h: rect.h, got: rectArea(rect), unit: unitText('cm2') })),
      solution: encodePlan({ p1: { c: 0, r: 0, w: s, h: s } }),
      answerText: String(area),
    });
  },
};

const drawTwo: Geo4Family = {
  family: 'drawTwo',
  skill: 'Draw two different rectangles with the same area: the same area can have different shapes.',
  difficulties: ['advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const area = pick(r, [12, 16, 18, 24]);
    const pairs: [number, number][] = [];
    // one entry per shape (turning a rectangle does not make a different one): width >= height
    for (let w = 2; w <= 9; w += 1) if (area % w === 0 && area / w >= 2 && area / w <= 6 && w >= area / w) pairs.push([w, area / w]);
    const [first, second] = [pairs[0], pairs[pairs.length - 1]];
    const rules = [{ key: k('rule.area'), params: { n: area, unit: unitText('cm2') } }];
    return rectsQuestion({
      id,
      family: 'drawTwo',
      difficulty,
      promptKey: k('q.drawTwo'),
      promptParams: { area, unit: unitText('cm2') },
      noteKey: k('note.drawTwo'),
      response: { type: 'rects', cols: 9, rows: 8, slots: [{ id: 'p1', rules }, { id: 'p2', rules }], unit: unitText('cm2') },
      evaluate: (value): Evaluation => {
        const plan = decodePlan(value, ['p1', 'p2']);
        const got = ['p1', 'p2'].filter((slot) => plan[slot]);
        if (got.length < 2) return { correct: false, messageKey: k('fb.drawTwo.one'), messageParams: { area } };
        const bad = got.filter((slot) => rectArea(plan[slot]!) !== area);
        if (bad.length > 0) return { correct: false, messageKey: k('fb.draw.wrongArea'), messageParams: { area, got: rectArea(plan[bad[0]]!), w: plan[bad[0]]!.w, h: plan[bad[0]]!.h, unit: unitText('cm2') }, marks: marksFor(bad, 'wrong') };
        const a = plan.p1!;
        const b = plan.p2!;
        const sameShape = Math.min(a.w, a.h) === Math.min(b.w, b.h) && Math.max(a.w, a.h) === Math.max(b.w, b.h);
        if (sameShape) return { correct: false, messageKey: k('fb.drawTwo.same'), messageParams: { area }, marks: marksFor(['p2'], 'wrong') };
        return { correct: true, messageKey: k('fb.drawTwo.ok'), messageParams: { area, a: `${a.w} × ${a.h}`, b: `${b.w} × ${b.h}` }, marks: marksFor(['p1', 'p2'], 'correct') };
      },
      solution: encodePlan({ p1: { c: 0, r: 0, w: first[0], h: first[1] }, p2: { c: 0, r: first[1], w: second[0], h: second[1] } }),
      answerText: String(area),
    });
  },
};

// ------------------------------------------------------------------ a strip around a rectangle

const stripAround: Geo4Family = {
  family: 'stripAround',
  skill: 'Area of a path (strip) around a rectangular garden: outer rectangle minus inner rectangle.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const advanced = difficulty === 'advanced';
    const w = int(r, 3, advanced ? 7 : 6);
    const h = int(r, 2, advanced ? 5 : 4);
    const p = advanced ? int(r, 1, 2) : 1;
    const inner: Rect = { c: p, r: p, w, h };
    const outer: Rect = { c: 0, r: 0, w: w + 2 * p, h: h + 2 * p };
    const innerKeys = new Set(rectKeys(inner));
    const strip = rectKeys(outer).filter((key) => !innerKeys.has(key));
    const total = rectArea(outer);
    const askTotal = advanced && r() < 0.4;
    return countQuestion({
      id,
      family: 'stripAround',
      difficulty,
      promptKey: k(askTotal ? 'q.stripTotal' : 'q.strip'),
      promptParams: { w, h, p, unit: unitText('m2') },
      noteKey: k(askTotal ? 'note.stripTotal' : 'note.strip'),
      figure: makeFigure(
        [
          { tone: 'shape', cells: [...innerKeys], units: !advanced },
          { tone: 'strip', cells: strip, units: !advanced },
        ],
        [{ x: p + w / 2, y: p + h / 2, text: `${w} × ${h}`, tone: 'dim' }, { x: p / 2, y: outer.h / 2, text: String(p), tone: 'dim' }],
      ),
      answer: askTotal ? total : strip.length,
      unit: 'm2',
      feedbackKey: k(askTotal ? 'fb.stripTotal' : 'fb.strip'),
      feedbackParams: { total, garden: w * h, strip: stripArea(w, h, p), tw: w + 2 * p, th: h + 2 * p, unit: unitText('m2') },
      mistakes: askTotal ? [{ value: strip.length, key: k('fb.stripTotal'), params: { total, garden: w * h, strip: strip.length, tw: w + 2 * p, th: h + 2 * p, unit: unitText('m2') } }] : [{ value: total, key: k('fb.stripWhole'), params: { total, garden: w * h, strip: strip.length, unit: unitText('m2') } }],
    });
  },
};

export const COMPOSITE_FAMILIES: Geo4Family[] = [compositeAdd, compositeSubtract, partitionShape, equalPartition, drawRect, drawTwo, stripAround];

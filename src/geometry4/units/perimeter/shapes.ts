/**
 * Shapes made of unit squares (G4G-04): build a shape that satisfies one or both constraints (only feasible
 * challenges are published, each proved by exhaustive enumeration in the tests), decide whether a combination
 * is possible, and see how joining, cutting, rearranging and cutting out change the perimeter and the area.
 */
import type { Evaluation, Geo4Family, Geo4Question } from '../../question';
import {
  boundaryLength,
  cellKey,
  checkShape,
  connectedComponents,
  connectedShapes,
  decodeCells,
  encodeCells,
  holesOf,
  inBounds,
  isRectangleRegion,
  minPerimeterForArea,
  outerBoundaryLength,
  holeBoundaryLength,
  parseCellKey,
  rectKeys,
  shapeFacts,
  unionOfRects,
  type Rect,
  type ShapeProblem,
} from '../../../geometry/grid';
import { countQuestion, figureChoice, int, k, lengthUnit, makeFigure, pairFigure, pick, randomShape, rectLayer, unitText } from './common';

// ------------------------------------------------------------------ build a shape under constraints

interface BuildSpec {
  id: string;
  family: string;
  difficulty: 'basic' | 'intermediate' | 'advanced';
  cols: number;
  rows: number;
  area: number;
  perimeter: number;
  notRectangle?: boolean;
  promptKey: string;
  promptParams: Record<string, string | number>;
  noteKey?: string;
  solution: ReadonlySet<string>;
  /** Wording of the wrong-perimeter feedback (the greatest / least possible perimeter). */
  hintKey?: string;
}

const PROBLEM_ORDER: ShapeProblem[] = ['disconnected', 'holes', 'area', 'perimeter'];

function buildQuestion(spec: BuildSpec): Geo4Question {
  const rules = { area: spec.area, perimeter: spec.perimeter, connected: true, allowHoles: false } as const;
  return {
    id: spec.id,
    family: spec.family,
    difficulty: spec.difficulty,
    promptKey: spec.promptKey,
    promptParams: spec.promptParams,
    noteKey: spec.noteKey,
    response: { type: 'cells', cols: spec.cols, rows: spec.rows },
    solution: encodeCells(spec.solution),
    answerText: `${spec.area}, ${spec.perimeter}`,
    evaluate: (value): Evaluation => {
      const cells = decodeCells(value);
      if (cells === null || cells.size === 0) return { correct: false, messageKey: k('fb.build.empty') };
      for (const key of cells) {
        const { c, r } = parseCellKey(key);
        if (!inBounds({ cols: spec.cols, rows: spec.rows }, c, r)) return { correct: false, messageKey: k('fb.build.empty') };
      }
      const facts = shapeFacts(cells);
      const params = { area: spec.area, p: spec.perimeter, gotArea: facts.area, gotP: facts.perimeter, pieces: facts.components, min: minPerimeterForArea(spec.area), max: 2 * spec.area + 2 };
      const problems = checkShape(cells, rules);
      if (problems.length === 0 && spec.notRectangle && isRectangleRegion(cells)) return { correct: false, messageKey: k('fb.build.rectangle'), messageParams: params };
      const first = PROBLEM_ORDER.find((problem) => problems.includes(problem));
      if (first) {
        const variant = first === 'perimeter' && spec.hintKey ? (spec.hintKey === 'most' ? 'perimeterMost' : 'perimeterLeast') : first;
        return { correct: false, messageKey: k(`fb.build.${variant}`), messageParams: params };
      }
      return { correct: true, messageKey: k('fb.build.ok'), messageParams: params };
    },
  };
}

const buildShape: Geo4Family = {
  family: 'buildShape',
  skill: 'Build a connected shape of unit squares with a given area and a given perimeter (several shapes may work); some tasks exclude rectangles.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'cells',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = difficulty === 'basic' ? int(r, 4, 6) : difficulty === 'intermediate' ? int(r, 5, 8) : int(r, 6, 9);
    const notRectangle = difficulty === 'advanced' && r() < 0.6;
    let witness = randomShape(r, n, 5, 5);
    for (let attempt = 0; attempt < 200 && notRectangle && isRectangleRegion(witness); attempt += 1) witness = randomShape(r, n, 5, 5);
    if (notRectangle && isRectangleRegion(witness)) witness = new Set(connectedShapes(n).find((shape) => !isRectangleRegion(new Set(shape))) ?? witness);
    const p = boundaryLength(witness);
    const cols = Math.max(5, Math.min(n, 9));
    return buildQuestion({
      id,
      family: 'buildShape',
      difficulty,
      cols,
      rows: 5,
      area: n,
      perimeter: p,
      notRectangle,
      promptKey: k(notRectangle ? 'q.buildNot' : 'q.build'),
      promptParams: { area: n, p },
      noteKey: k('note.build'),
      solution: witness,
    });
  },
};

const extremeShape: Geo4Family = {
  family: 'extremeShape',
  skill: 'With a fixed number of squares build the shape with the greatest possible perimeter (a chain, 2n + 2) or the least possible (as square as possible).',
  difficulties: ['intermediate', 'advanced'],
  response: 'cells',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = difficulty === 'intermediate' ? int(r, 5, 7) : int(r, 6, 9);
    const most = r() < 0.5;
    const perimeter = most ? 2 * n + 2 : minPerimeterForArea(n);
    const witness = most
      ? unionOfRects([{ c: 0, r: 0, w: n, h: 1 }])
      : new Set(connectedShapes(n).find((shape) => boundaryLength(new Set(shape)) === perimeter && holesOf(new Set(shape)).size === 0) ?? []);
    return buildQuestion({
      id,
      family: 'extremeShape',
      difficulty,
      cols: Math.max(6, n),
      rows: 5,
      area: n,
      perimeter,
      promptKey: k(most ? 'q.extremeMost' : 'q.extremeLeast'),
      promptParams: { area: n },
      noteKey: k('note.extreme'),
      solution: witness,
      hintKey: most ? 'most' : 'least',
    });
  },
};

// ------------------------------------------------------------------ is the combination possible?

const impossible: Geo4Family = {
  family: 'impossibleCombo',
  skill: 'Can a connected shape of a given number of squares have a given perimeter? The perimeter is always even, at least as large as that of the squarest shape, and at most 2n + 2.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = difficulty === 'intermediate' ? int(r, 3, 6) : int(r, 5, 8);
    const min = minPerimeterForArea(n);
    const max = 2 * n + 2;
    const kind = pick(r, ['ok', 'ok', 'small', 'big', 'odd'] as const);
    const p = kind === 'ok' ? 2 * int(r, min / 2, max / 2) : kind === 'small' ? min - 2 * int(r, 1, Math.max(1, (min - 4) / 2)) : kind === 'big' ? max + 2 * int(r, 1, 3) : 2 * int(r, min / 2, max / 2) + 1;
    // the answer comes from the exhaustive list of shapes, not from the reasons above
    const possible = connectedShapes(n).some((shape) => boundaryLength(new Set(shape)) === p && holesOf(new Set(shape)).size === 0);
    const reason = possible ? 'ok' : p % 2 === 1 ? 'odd' : p < min ? 'small' : 'big';
    return figureChoice({
      id,
      family: 'impossibleCombo',
      difficulty,
      promptKey: k('q.possible'),
      promptParams: { area: n, p },
      noteKey: k('note.possible'),
      options: [
        { id: 'yes', labelKey: k('opt.yesPossible') },
        { id: 'no', labelKey: k('opt.noPossible') },
      ],
      correctId: possible ? 'yes' : 'no',
      columns: 2,
      explain: () => ({ messageKey: k(`fb.possible.${reason}`), messageParams: { area: n, p, min, max } }),
    });
  },
};

// ------------------------------------------------------------------ joining and cutting rectangles

const joinShapes: Geo4Family = {
  family: 'joinShapes',
  skill: 'Join two rectangles along a side: the area is the sum, but the perimeter is less than the sum of the two perimeters (the shared side is hidden).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len } = lengthUnit(r);
    for (;;) {
      const a: Rect = { c: 0, r: 0, w: int(r, 2, 5), h: int(r, 2, 4) };
      const bw = int(r, 2, 5);
      const bh = int(r, 2, 4);
      const vertical = difficulty === 'advanced' && r() < 0.5;
      const offset = int(r, -(vertical ? bw - 1 : bh - 1), vertical ? a.w - 1 : a.h - 1);
      const b: Rect = vertical ? { c: a.c + offset, r: a.h, w: bw, h: bh } : { c: a.w, r: a.r + offset, w: bw, h: bh };
      const minR = Math.min(a.r, b.r);
      const minC = Math.min(a.c, b.c);
      const shiftA = { ...a, c: a.c - minC, r: a.r - minR };
      const shiftB = { ...b, c: b.c - minC, r: b.r - minR };
      const cellsA = unionOfRects([shiftA]);
      const cellsB = unionOfRects([shiftB]);
      const joined = new Set([...cellsA, ...cellsB]);
      if (connectedComponents(joined).length !== 1 || cellsA.size + cellsB.size !== joined.size) continue;
      const pa = boundaryLength(cellsA);
      const pb = boundaryLength(cellsB);
      const p = boundaryLength(joined);
      const shared = (pa + pb - p) / 2;
      const params = { pa, pb, p, shared, area: joined.size, wa: a.w, ha: a.h, wb: bw, hb: bh, len: unitText(len) };
      return countQuestion({
        id,
        family: 'joinShapes',
        difficulty,
        promptKey: k('q.join'),
        promptParams: { wa: a.w, ha: a.h, wb: bw, hb: bh, len: unitText(len) },
        noteKey: k('note.join'),
        figure: makeFigure([rectLayer(shiftA, 'a'), rectLayer(shiftB, 'b')]),
        answer: p,
        unit: len,
        feedbackKey: k('fb.join'),
        feedbackParams: params,
        mistakes: [
          { value: pa + pb, key: k('fb.joinSum'), params },
          { value: joined.size, key: k('fb.mixArea'), params },
        ],
      });
    }
  },
};

const cutPieces: Geo4Family = {
  family: 'cutPieces',
  skill: 'Cut a rectangle into two pieces with one straight cut: the areas add up to the original, but the two perimeters add up to more (the cut counts twice).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len } = lengthUnit(r);
    const w = int(r, 4, difficulty === 'intermediate' ? 7 : 10);
    const h = int(r, 3, difficulty === 'intermediate' ? 5 : 7);
    const vertical = r() < 0.5;
    const t = vertical ? int(r, 1, w - 1) : int(r, 1, h - 1);
    const first: Rect = vertical ? { c: 0, r: 0, w: t, h } : { c: 0, r: 0, w, h: t };
    const second: Rect = vertical ? { c: t, r: 0, w: w - t, h } : { c: 0, r: t, w, h: h - t };
    const whole = unionOfRects([{ c: 0, r: 0, w, h }]);
    const sum = boundaryLength(new Set(rectKeys(first))) + boundaryLength(new Set(rectKeys(second)));
    const p = boundaryLength(whole);
    const cut = vertical ? h : w;
    const params = { p, sum, cut, w, h, len: unitText(len), pa: boundaryLength(new Set(rectKeys(first))), pb: boundaryLength(new Set(rectKeys(second))) };
    return countQuestion({
      id,
      family: 'cutPieces',
      difficulty,
      promptKey: k('q.cut'),
      promptParams: { w, h, len: unitText(len) },
      figure: makeFigure([rectLayer(first, 'a'), rectLayer(second, 'b')]),
      answer: sum,
      unit: len,
      feedbackKey: k('fb.cut'),
      feedbackParams: params,
      mistakes: [{ value: p, key: k('fb.cutSame'), params }],
    });
  },
};

// ------------------------------------------------------------------ rearranging: what stays the same?

/** Moves one square of a shape to another place next to the rest (a square whose removal keeps the shape in one piece). */
function moveOne(r: () => number, cells: ReadonlySet<string>): Set<string> | null {
  const movable = [...cells].filter((key) => {
    const rest = new Set(cells);
    rest.delete(key);
    return rest.size > 0 && connectedComponents(rest).length === 1;
  });
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const from = pick(r, movable);
    const rest = new Set(cells);
    rest.delete(from);
    const anchor = parseCellKey(pick(r, [...rest]));
    const [dc, dr] = pick(r, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const);
    const to = cellKey(anchor.c + dc, anchor.r + dr);
    if (rest.has(to) || to === from) continue;
    const next = new Set(rest).add(to);
    if (holesOf(next).size === 0) return next;
  }
  return null;
}

const rearrange: Geo4Family = {
  family: 'rearrange',
  skill: 'Move a square to a new place: the area stays the same, the perimeter may change. Say what stays the same.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const wantSame = r() < 0.4;
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const before = randomShape(r, int(r, 5, difficulty === 'intermediate' ? 7 : 9), 4, 4);
      const moved = moveOne(r, before);
      if (!moved) continue;
      const pb = boundaryLength(before);
      const pa = boundaryLength(moved);
      if ((pa === pb) !== wantSame) continue;
      const correct = pa === pb ? 'both' : 'areaOnly';
      return figureChoice({
        id,
        family: 'rearrange',
        difficulty,
        promptKey: k('q.rearrange'),
        figure: pairFigure(before, moved),
        options: [
          { id: 'both', labelKey: k('opt.bothSame') },
          { id: 'areaOnly', labelKey: k('opt.areaOnly') },
          { id: 'perimeterOnly', labelKey: k('opt.perimeterOnly') },
          { id: 'neither', labelKey: k('opt.neither') },
        ],
        correctId: correct,
        columns: 1,
        explain: () => ({ messageKey: k(`fb.rearrange.${correct}`), messageParams: { area: before.size, pa: pb, pb: pa, diff: Math.abs(pa - pb) } }),
      });
    }
    // fixed fallback: one square of a 2 x 2 block moved to the end of its row
    const before = new Set(['0,0', '1,0', '0,1', '1,1']);
    const after = new Set(['0,0', '1,0', '2,0', '0,1']);
    return figureChoice({
      id,
      family: 'rearrange',
      difficulty,
      promptKey: k('q.rearrange'),
      figure: pairFigure(before, after),
      options: [
        { id: 'both', labelKey: k('opt.bothSame') },
        { id: 'areaOnly', labelKey: k('opt.areaOnly') },
        { id: 'perimeterOnly', labelKey: k('opt.perimeterOnly') },
        { id: 'neither', labelKey: k('opt.neither') },
      ],
      correctId: 'areaOnly',
      columns: 1,
      explain: () => ({ messageKey: k('fb.rearrange.areaOnly'), messageParams: { area: 4, pa: boundaryLength(before), pb: boundaryLength(after), diff: Math.abs(boundaryLength(after) - boundaryLength(before)) } }),
    });
  },
};

// ------------------------------------------------------------------ cut-outs and holes (outer boundary vs hole boundary)

const cutout: Geo4Family = {
  family: 'cutout',
  skill: 'Cut something out of a rectangle: a corner piece keeps the perimeter, a notch in a side adds to it, a hole adds its own boundary. The wording says which boundary to measure.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len } = lengthUnit(r);
    const variant = difficulty === 'intermediate' ? pick(r, ['corner', 'notch'] as const) : pick(r, ['notch', 'hole', 'hole'] as const);
    const w = int(r, 5, 9);
    const h = int(r, 4, 6);
    const whole = unionOfRects([{ c: 0, r: 0, w, h }]);
    let cut: Rect;
    if (variant === 'corner') {
      const cw = int(r, 1, 2);
      const ch = int(r, 1, 2);
      cut = { c: r() < 0.5 ? 0 : w - cw, r: r() < 0.5 ? 0 : h - ch, w: cw, h: ch };
    } else if (variant === 'notch') {
      const cw = int(r, 1, 2);
      cut = { c: int(r, 1, w - 1 - cw), r: 0, w: cw, h: int(r, 1, 2) };
    } else {
      const cw = int(r, 1, 2);
      const ch = 1;
      cut = { c: int(r, 1, w - 1 - cw), r: int(r, 1, h - 1 - ch), w: cw, h: ch };
    }
    const cells = new Set(whole);
    for (const key of rectKeys(cut)) cells.delete(key);
    const facts = shapeFacts(cells);
    const scope = variant === 'hole' ? pick(r, ['outer', 'hole', 'all'] as const) : 'all';
    const answer = scope === 'outer' ? outerBoundaryLength(cells) : scope === 'hole' ? holeBoundaryLength(cells) : boundaryLength(cells);
    const params = { before: 2 * (w + h), p: facts.perimeter, outer: facts.outerPerimeter, hole: facts.holePerimeter, w, h, cw: cut.w, ch: cut.h, len: unitText(len) };
    const promptKey = variant === 'hole' ? `q.cutout.hole.${scope}` : `q.cutout.${variant}`;
    const mistakes: { value: number; key: string; params: Record<string, number | string> }[] = [];
    if (variant === 'hole') {
      if (scope === 'all') mistakes.push({ value: facts.outerPerimeter, key: k('fb.forgotHole'), params });
      if (scope === 'outer') mistakes.push({ value: facts.perimeter, key: k('fb.countedHole'), params });
    } else if (variant === 'notch') mistakes.push({ value: 2 * (w + h), key: k('fb.forgotNotch'), params });
    return countQuestion({
      id,
      family: 'cutout',
      difficulty,
      promptKey: k(promptKey),
      promptParams: { w, h, len: unitText(len) },
      figure: makeFigure([{ tone: 'shape', cells: [...cells] }, { tone: 'cut', cells: rectKeys(cut), units: false }]),
      answer,
      unit: len,
      feedbackKey: k(`fb.cutout.${variant === 'hole' ? `hole.${scope}` : variant}`),
      feedbackParams: params,
      mistakes: mistakes.filter((m) => m.value !== answer),
    });
  },
};

export const SHAPE_FAMILIES: Geo4Family[] = [buildShape, extremeShape, impossible, joinShapes, cutPieces, rearrange, cutout];

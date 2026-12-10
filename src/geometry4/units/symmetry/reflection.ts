/**
 * Reflection families (G4G-05): recognise a mirror line or its absence with a virtual fold, tell axes from diagonals,
 * count and pick all the axes (slanted ones too), find mirror images on a grid, complete patterns with one or two axes
 * (cells missing on both sides), predict what a folded-and-cut paper looks like when opened.
 * Every answer is decided by the shared transformation engine (`src/geometry/transform`).
 */
import { setMarks, type Geo4Difficulty, type Geo4Family, type Geo4Question } from '../../question';
import {
  analyzeCells,
  analyzePolygon,
  applyMotion,
  centroidOf,
  closeUnder,
  familiarShape,
  layoutMotions,
  lineText,
  mirror,
  preserves,
  ptEq,
  reflectionMatches,
  type FamiliarKind,
  type Layout,
  type MirrorLine,
  type PolygonSymmetry,
  type Vec,
} from '../../../geometry/transform';
import { connectedComponents } from '../../../geometry/grid/regions';
import { cellKey, type GridSpec } from '../../../geometry/grid/cells';
import { approximate } from '../../../geometry/transform/figures';
import { pt } from '../../../signedNumbers/plane/planeModel';
import { rat } from '../../../signedNumbers/rational';
import type { SymFig, SymLine } from '../../symFigure';
import {
  YES_NO_OPTIONS,
  choiceQuestion,
  countQuestion,
  int,
  pick,
  pickFigure,
  poolFigure,
  shuffled,
  sk,
  turnedBy,
  unitKeys,
  withFig,
  type FigureGroup,
  type Rand,
} from './common';
import { completionEvaluator, encodeKeys, squareCompletion, squareFigure, type SquareOptions } from './completion';
import { gridLine, lineAt, makeFig, pointAt, polyOf, radiusOf, squarePoly, standardFolds } from './draw';

const k = unitKeys('reflection');

/** Axes that lie along a grid direction (multiples of 45 degrees), so the four virtual folds can test them. */
const foldable = (s: PolygonSymmetry): boolean => s.axes.every((a) => Math.abs(a / 45 - Math.round(a / 45)) < 1e-6);

/** The figure with the four folds a student can try (vertical, horizontal, two diagonals), all through the centre. */
function foldFigure(poly: Vec[]): SymFig {
  const c = centroidOf(poly);
  return makeFig({ polys: [polyOf(poly)], folds: standardFolds(c, radiusOf(poly) * 1.35) });
}

const LETTER_SHAPE_DESIGN: FigureGroup[] = ['letter', 'design', 'shape'];
const LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface LineSpec {
  through: Vec;
  deg: number;
}

/** Are two line specifications the same line (same direction, no distance between them)? */
function sameLineSpec(a: LineSpec, b: LineSpec): boolean {
  const d = (((a.deg - b.deg) % 180) + 180) % 180;
  if (d > 1e-6 && 180 - d > 1e-6) return false;
  const nx = -Math.sin((a.deg * Math.PI) / 180);
  const ny = Math.cos((a.deg * Math.PI) / 180);
  return Math.abs((a.through.x - b.through.x) * nx + (a.through.y - b.through.y) * ny) < 1e-6;
}

// ------------------------------------------------------------------ does the figure have a line of symmetry?

const hasAxis: Geo4Family = {
  family: 'hasAxis',
  skill: 'Fold a figure virtually and decide whether it has a line of symmetry, including near-miss figures.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const wantAxis = r() < 0.5;
    const base = pickFigure(r, LETTER_SHAPE_DESIGN, (s) => (s.axisCount > 0) === wantAxis && foldable(s));
    let poly = turnedBy(r, base.poly, difficulty === 'basic' ? 90 : 45);
    let near = false;
    if (difficulty === 'intermediate' && base.group === 'design' && r() < 0.4) {
      // A near miss: the ideal snowflake or butterfly with a few corners moved, like a photograph.
      poly = approximate(poly, r, 0.07);
      near = true;
    }
    const sym = analyzePolygon(poly);
    return withFig(
      choiceQuestion({
        id,
        family: 'hasAxis',
        difficulty,
        promptKey: k('q.hasAxis'),
        noteKey: k('note.hasAxis'),
        options: YES_NO_OPTIONS,
        correctId: sym.axisCount > 0 ? 'yes' : 'no',
        explain: () => ({ messageKey: sym.axisCount > 0 ? k('fb.hasAxis.yes') : near ? k('fb.hasAxis.near') : k('fb.hasAxis.no'), messageParams: { n: sym.axisCount } }),
        answerText: sym.axisCount > 0 ? 'yes' : 'no',
      }),
      foldFigure(poly),
    );
  },
};

// ------------------------------------------------------------------ is this dashed line an axis? (diagonals, shifted and turned lines)

type LineKind = 'axis' | 'diagonal' | 'shifted' | 'turned' | 'central';

const QUADRILATERALS: FamiliarKind[] = ['rectangle', 'square', 'parallelogram', 'rhombus', 'kite'];

/** A dashed line near the figure; the engine (not this function) says whether it is an axis. */
function candidateLine(r: Rand, poly: Vec[], sym: PolygonSymmetry, kind: LineKind): LineSpec & { kind: LineKind } {
  const c = sym.center;
  const radius = radiusOf(poly);
  if (kind === 'diagonal' && poly.length === 4) {
    const start = int(r, 0, 1);
    const a = poly[start];
    const b = poly[start + 2];
    return { through: a, deg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, kind };
  }
  if (sym.axes.length > 0) {
    const axis = pick(r, sym.axes);
    if (kind === 'shifted') {
      const nx = -Math.sin((axis * Math.PI) / 180);
      const ny = Math.cos((axis * Math.PI) / 180);
      const s = (r() < 0.5 ? -1 : 1) * radius * 0.3;
      return { through: { x: c.x + nx * s, y: c.y + ny * s }, deg: axis, kind };
    }
    if (kind === 'turned') return { through: c, deg: axis + (r() < 0.5 ? 1 : -1) * (15 + 15 * int(r, 0, 1)), kind };
    return { through: c, deg: axis, kind: 'axis' };
  }
  return { through: c, deg: 90 * int(r, 0, 1) + 45 * int(r, 0, 1), kind: 'central' };
}

const isAxisQ: Geo4Family = {
  family: 'isAxis',
  skill: 'Decide whether a dashed line is an axis of symmetry: true axes, diagonals, shifted lines, turned lines.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, difficulty === 'basic' ? (['axis', 'shifted', 'central'] as const) : (['axis', 'diagonal', 'shifted', 'turned', 'diagonal'] as const));
    const base = kind === 'diagonal' ? poolFigure(r, 'shape', pick(r, QUADRILATERALS)) : pickFigure(r, LETTER_SHAPE_DESIGN, (s) => (kind === 'central' ? s.axisCount === 0 : s.axisCount > 0));
    const poly = turnedBy(r, base.poly, 90);
    const sym = analyzePolygon(poly);
    const line = candidateLine(r, poly, sym, kind);
    const isAxis = reflectionMatches(poly, line.through, line.deg);
    const radius = radiusOf(poly);
    const fig = makeFig({
      polys: [polyOf(poly)],
      lines: [lineAt('line', line.through, line.deg, radius * 1.3, line.kind === 'diagonal' ? 'diagonal' : 'candidate')],
      folds: standardFolds(sym.center, radius * 1.35),
    });
    const reason = isAxis ? 'yes' : line.kind === 'diagonal' ? 'diagonal' : line.kind === 'shifted' ? 'shifted' : line.kind === 'turned' ? 'turned' : 'none';
    return withFig(
      choiceQuestion({
        id,
        family: 'isAxis',
        difficulty,
        promptKey: k('q.isAxis'),
        noteKey: k('note.isAxis'),
        options: YES_NO_OPTIONS,
        correctId: isAxis ? 'yes' : 'no',
        explain: () => ({ messageKey: k(`fb.isAxis.${reason}`) }),
        answerText: isAxis ? 'yes' : 'no',
      }),
      fig,
    );
  },
};

// ------------------------------------------------------------------ count the axes

const countAxes: Geo4Family = {
  family: 'countAxes',
  skill: 'Count all the axes of symmetry of a figure (none, one, several, slanted ones included).',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = pickFigure(r, LETTER_SHAPE_DESIGN, (s) => s.axisCount <= (difficulty === 'basic' ? 4 : 8) && (difficulty !== 'basic' || foldable(s)));
    const poly = turnedBy(r, base.poly, difficulty === 'basic' ? 90 : 45);
    const sym = analyzePolygon(poly);
    return withFig(
      countQuestion({
        id,
        family: 'countAxes',
        difficulty,
        promptKey: k('q.countAxes'),
        noteKey: k('note.countAxes'),
        answer: sym.axisCount,
        feedbackKey: k('fb.countAxes.ok'),
        feedbackParams: { n: sym.axisCount },
        mistakes: poly.length !== sym.axisCount ? [{ value: poly.length, key: k('fb.countAxes.sides'), params: { n: sym.axisCount, sides: poly.length } }] : [],
      }),
      foldFigure(poly),
    );
  },
};

// ------------------------------------------------------------------ pick all the axes among drawn lines

function axesEvaluator(ids: string[], correct: string[]): Geo4Question['evaluate'] {
  return (value) => {
    const tokens = value === '' ? [] : value.split(',');
    if (tokens.some((x) => !ids.includes(x))) return { correct: false, messageKey: sk('fb.invalid') };
    const chosen = tokens;
    const same = chosen.length === correct.length && correct.every((x) => chosen.includes(x));
    const missing = correct.filter((x) => !chosen.includes(x)).length;
    const extra = chosen.filter((x) => !correct.includes(x)).length;
    return {
      correct: same,
      messageKey: same ? k('fb.selectAxes.ok') : missing > 0 && extra > 0 ? k('fb.selectAxes.both') : missing > 0 ? k('fb.selectAxes.missing') : k('fb.selectAxes.extra'),
      messageParams: { n: correct.length, missing, extra },
      marks: setMarks(chosen, correct),
    };
  };
}

const selectAxes: Geo4Family = {
  family: 'selectAxes',
  skill: 'Pick every axis of symmetry among the drawn lines (some are diagonals or shifted lines); possibly none.',
  difficulties: ['intermediate', 'advanced'],
  response: 'axes',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const wantAxes = r() < 0.85;
    const base = pickFigure(r, difficulty === 'advanced' ? LETTER_SHAPE_DESIGN : ['letter', 'shape'], (s) => (wantAxes ? s.axisCount >= 1 && s.axisCount <= 4 : s.axisCount === 0));
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    const radius = radiusOf(poly);
    const c = sym.center;
    const limit = difficulty === 'advanced' ? 6 : 5;
    // The true axes plus decoys (turned, shifted, a diagonal of the shape), then central lines up to four in all.
    const specs: LineSpec[] = sym.axes.map((deg) => ({ through: c, deg }));
    for (const kind of shuffled(r, ['turned', 'shifted', 'diagonal', 'central'] as const)) {
      if (specs.length >= limit) break;
      const cand = candidateLine(r, poly, sym, kind);
      if (!specs.some((s) => sameLineSpec(s, cand))) specs.push(cand);
    }
    for (const deg of shuffled(r, [0, 45, 90, 135])) {
      if (specs.length >= 4) break;
      const cand = { through: c, deg };
      if (!specs.some((s) => sameLineSpec(s, cand))) specs.push(cand);
    }
    const ordered = shuffled(r, specs);
    const lines = ordered.map((s, i) => lineAt(`L${i + 1}`, s.through, s.deg, radius * 1.3, 'candidate', LABELS[i]));
    const ids = lines.map((l) => l.id);
    // The engine decides, line by line, which drawn lines are axes.
    const correct = ordered.flatMap((s, i) => (reflectionMatches(poly, s.through, s.deg) ? [`L${i + 1}`] : []));
    return {
      id,
      family: 'selectAxes',
      difficulty,
      promptKey: k('q.selectAxes'),
      noteKey: k('note.selectAxes'),
      symFigure: makeFig({ polys: [polyOf(poly)], lines }),
      response: { type: 'axes', candidates: ids },
      evaluate: axesEvaluator(ids, correct),
      solution: [...correct].sort().join(','),
      answerText: correct.length === 0 ? '0' : correct.map((x) => LABELS[ids.indexOf(x)]).join(', '),
    };
  },
};

// ------------------------------------------------------------------ the mirror image of a point on a grid (exact)

const mirrorPoint: Geo4Family = {
  family: 'mirrorPoint',
  skill: 'Find the mirror image of a point in a horizontal, vertical or diagonal line on a grid (exact lattice reflection).',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const size = 8;
    const inside = (q: { x: { n: number; d: number }; y: { n: number; d: number } }) => q.x.d === 1 && q.y.d === 1 && q.x.n >= 0 && q.x.n <= size && q.y.n >= 0 && q.y.n <= size;
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const kind = pick(r, difficulty === 'intermediate' ? (['v', 'h'] as const) : (['v', 'h', 'up', 'down'] as const));
      const c = kind === 'v' || kind === 'h' ? int(r, 2, 6) : kind === 'up' ? int(r, -3, 3) : int(r, 5, 11);
      const line: MirrorLine = { kind, c: rat(c) };
      const p = pt(int(r, 0, size), int(r, 0, size));
      const image = applyMotion(mirror(line), p);
      if (ptEq(p, image) || !inside(image)) continue;
      const iy = image.y.n;
      const ix = image.x.n;
      // Wrong images: reflected in the other kind of line, slid by one, turned half a turn about the middle of the grid.
      const other: MirrorLine['kind'] = kind === 'v' ? 'h' : kind === 'h' ? 'v' : kind === 'up' ? 'down' : 'up';
      const decoys = [
        applyMotion(mirror({ kind: other, c: rat(c) }), p),
        pt(ix + (r() < 0.5 ? 1 : -1), iy),
        pt(ix, iy + (r() < 0.5 ? 1 : -1)),
        applyMotion({ kind: 'rotate', center: pt(size / 2, size / 2), turns: 2 }, p),
      ];
      const options = [image];
      for (const d of decoys) if (inside(d) && !options.some((o) => ptEq(o, d)) && !ptEq(d, p)) options.push(d);
      if (options.length < 4) continue;
      const four = shuffled(r, options.slice(0, 4));
      const labels = ['A', 'B', 'C', 'D'];
      const ends =
        kind === 'v' ? { a: [c, 0], b: [c, size] }
        : kind === 'h' ? { a: [0, c], b: [size, c] }
        : kind === 'up' ? { a: [Math.max(0, -c), Math.max(0, -c) + c], b: [Math.min(size, size - c), Math.min(size, size - c) + c] }
        : { a: [Math.max(0, c - size), c - Math.max(0, c - size)], b: [Math.min(size, c), c - Math.min(size, c)] };
      const fig = makeFig({
        polys: [],
        lines: [{ id: 'axis', a: [ends.a[0], ends.a[1]], b: [ends.b[0], ends.b[1]], tone: 'axis' }],
        points: [pointAt('P', { x: p.x.n, y: p.y.n }, 'point', 'P'), ...four.map((q, i) => pointAt(labels[i], { x: q.x.n, y: q.y.n }, 'point', labels[i]))],
        grid: [0, 0, size, size],
        box: [-0.7, -0.7, size + 0.7, size + 0.7],
      });
      // Grading is geometric: an option is right when it is exactly the mirror image of P in the drawn line.
      const optionPt = new Map(labels.map((l, i) => [l, four[i]]));
      const isImage = (label: string) => {
        const q = optionPt.get(label);
        return q !== undefined && ptEq(q, applyMotion(mirror(line), p));
      };
      const correctLabel = labels.find(isImage)!;
      return withFig(
        choiceQuestion({
          id,
          family: 'mirrorPoint',
          difficulty,
          promptKey: k('q.mirrorPoint'),
          noteKey: k('note.mirrorPoint'),
          options: labels.map((l) => ({ id: l, label: l })),
          correctId: correctLabel,
          columns: 2,
          explain: (picked) => ({ messageKey: picked === correctLabel ? k('fb.mirrorPoint.ok') : k('fb.mirrorPoint.no'), messageParams: { line: lineText(line) } }),
          answerText: correctLabel,
        }),
        fig,
      );
    }
    throw new Error('mirrorPoint: no layout found');
  },
};

// ------------------------------------------------------------------ complete a pattern (one or two axes)

function completionQuestion(id: string, family: string, difficulty: Geo4Difficulty, options: SquareOptions, promptKey: string, noteKey: string, r: Rand): Geo4Question {
  const task = squareCompletion(r, options);
  const keys = { ok: k('fb.complete.ok'), missing: k('fb.complete.missing'), extra: k('fb.complete.extra'), both: k('fb.complete.both'), invalid: k('fb.complete.invalid') };
  return {
    id,
    family,
    difficulty,
    promptKey,
    noteKey,
    symFigure: squareFigure(task),
    response: { type: 'symgrid', lattice: 'square', cols: task.grid.cols, rows: task.grid.rows, given: [...task.given].sort() },
    evaluate: completionEvaluator('square', task.full, task.given, keys),
    solution: encodeKeys(task.full, 'square'),
    answerText: String(task.full.size - task.given.size),
  };
}

const completeOne: Geo4Family = {
  family: 'completeOne',
  skill: 'Complete a pattern on a square grid so that it is symmetric about one marked axis (vertical, horizontal or diagonal), with cells missing on one side or on both sides.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'symgrid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const layout = pick(r, difficulty === 'basic' ? (['v', 'h'] as const) : (['v', 'h', 'up', 'down'] as const));
    const diagonal = layout === 'up' || layout === 'down';
    const cols = difficulty === 'basic' ? 6 : 8;
    const rows = diagonal ? cols : difficulty === 'basic' ? 6 : pick(r, [6, 8]);
    const both = difficulty !== 'basic' && r() < 0.6;
    const unfold = difficulty === 'advanced' && !diagonal && !both && r() < 0.5;
    return completionQuestion(
      id,
      'completeOne',
      difficulty,
      { layout, cols, rows, mode: both ? 'orbits' : 'oneSide', density: difficulty === 'basic' ? 0.2 : 0.24, maxMissing: difficulty === 'basic' ? 9 : 14 },
      unfold ? k(`q.unfold.${layout}`) : k(`q.complete.${both ? 'both.' : ''}${layout}`),
      both ? k('note.completeBoth') : k('note.complete'),
      r,
    );
  },
};

const completeTwo: Geo4Family = {
  family: 'completeTwo',
  skill: 'Complete a pattern that must be symmetric about two axes at once (vertical and horizontal, or both diagonals).',
  difficulties: ['intermediate', 'advanced'],
  response: 'symgrid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const layout: Layout = pick(r, ['vh', 'diagonals'] as const);
    const size = difficulty === 'intermediate' ? 6 : 8;
    return completionQuestion(id, 'completeTwo', difficulty, { layout, cols: size, rows: size, mode: difficulty === 'advanced' ? 'orbits' : 'oneSide', density: 0.2, minMissing: 4, maxMissing: 20 }, k(`q.complete.two.${layout}`), k('note.completeTwo'), r);
  },
};

// ------------------------------------------------------------------ pick all the axes of a pattern on the grid

const drawAxes: Geo4Family = {
  family: 'drawAxes',
  skill: 'Pick all the axes (vertical, horizontal and diagonal) of a pattern of squares among the lines drawn on the grid; or none.',
  difficulties: ['intermediate', 'advanced'],
  response: 'axes',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = difficulty === 'intermediate' ? 6 : 8;
    const grid: GridSpec = { cols: n, rows: n };
    const box = { x1: 0, x2: n, y1: -n, y2: 0 };
    const half = n / 2;
    const shift = r() < 0.5 ? 1 : -1;
    const lineList: MirrorLine[] = [
      { kind: 'v', c: rat(half) },
      { kind: 'h', c: rat(-half) },
      { kind: 'up', c: rat(-n) },
      { kind: 'down', c: rat(0) },
      { kind: 'v', c: rat(half + shift) },
      { kind: 'h', c: rat(-half + shift) },
    ];
    const candidates = shuffled(r, lineList);
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const layout = pick(r, ['v', 'h', 'vh', 'up', 'down', 'diagonals', 'turn2', 'turn4', 'none'] as const);
      const seed = new Set<string>();
      for (let row = 0; row < n; row += 1) for (let c = 0; c < n; c += 1) if (r() < 0.22) seed.add(cellKey(c, row));
      if (seed.size < 3) continue;
      const cells = layout === 'none' ? seed : closeUnder(seed, layoutMotions(layout, grid), grid);
      if (!cells || cells.size < 5 || cells.size > n * n * 0.65) continue;
      // Every true axis of the pattern must be among the drawn lines: the question is "pick all the axes of the pattern".
      const found = analyzeCells(cells).axes;
      if (!found.every((a) => candidates.some((cand) => cand.kind === a.kind && cand.c.n === a.c.n && cand.c.d === a.c.d))) continue;
      const lines = candidates.map((line, i) => gridLine(`L${i + 1}`, line, box, 'candidate', LABELS[i]));
      const ids = lines.map((l) => l.id);
      const correct = candidates.flatMap((line, i) => (preserves(cells, mirror(line)) ? [`L${i + 1}`] : []));
      return {
        id,
        family: 'drawAxes',
        difficulty,
        promptKey: k('q.drawAxes'),
        noteKey: k('note.drawAxes'),
        symFigure: makeFig({ polys: [...cells].map((key) => squarePoly(key, 'shape')), lines, box: [0, -n, n, 0], pad: 0.04, grid: [0, -n, n, 0] }),
        response: { type: 'axes', candidates: ids },
        evaluate: axesEvaluator(ids, correct),
        solution: [...correct].sort().join(','),
        answerText: correct.length === 0 ? '0' : correct.map((x) => LABELS[ids.indexOf(x)]).join(', '),
      };
    }
    throw new Error('drawAxes: no pattern found');
  },
};

// ------------------------------------------------------------------ fold and cut: how many holes when the paper is opened?

const foldCutCount: Geo4Family = {
  family: 'foldCutCount',
  skill: 'Predict the result of folding a paper once or twice and cutting squares out of it: how many separate holes when it is opened (holes on a fold join into one).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const twice = difficulty === 'advanced' && r() < 0.6;
    const cols = pick(r, [6, 8]);
    const rows = twice ? pick(r, [6, 8]) : 6;
    const layout: Layout = twice ? 'vh' : 'v';
    const grid: GridSpec = { cols, rows };
    const w = cols / 2;
    const h = twice ? rows / 2 : rows;
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const cut = new Set<string>();
      const wanted = int(r, 2, difficulty === 'intermediate' ? 3 : 4);
      while (cut.size < wanted) cut.add(cellKey(int(r, 0, w - 1), int(r, 0, h - 1)));
      const opened = closeUnder(cut, layoutMotions(layout, grid), grid)!;
      const holes = connectedComponents(opened).length;
      // The interesting questions are those where holes on the fold (or touching each other) join up.
      if (holes === cut.size * (twice ? 4 : 2) || holes > 9) continue;
      const fold: SymLine[] = [{ id: 'fold-v', a: [w, -h], b: [w, 0], tone: 'axis' }];
      if (twice) fold.push({ id: 'fold-h', a: [0, -h], b: [w, -h], tone: 'axis' });
      return withFig(
        countQuestion({
          id,
          family: 'foldCutCount',
          difficulty,
          promptKey: k(twice ? 'q.foldCut.two' : 'q.foldCut.one'),
          noteKey: k('note.foldCut'),
          answer: holes,
          feedbackKey: k('fb.foldCut.ok'),
          feedbackParams: { n: holes, cuts: cut.size },
          mistakes: [
            { value: cut.size, key: k('fb.foldCut.same'), params: { n: holes, cuts: cut.size } },
            { value: cut.size * (twice ? 4 : 2), key: k('fb.foldCut.double'), params: { n: holes, cuts: cut.size } },
          ],
        }),
        makeFig({
          polys: [{ pts: [[0, -h], [w, -h], [w, 0], [0, 0]], tone: 'alt' }, ...[...cut].map((key) => squarePoly(key, 'cut'))],
          lines: fold,
          box: [-0.3, -h - 0.3, w + 0.3, 0.3],
          pad: 0,
        }),
      );
    }
    throw new Error('foldCutCount: no paper found');
  },
};

// ------------------------------------------------------------------ claims and misconceptions

const claimCount: Geo4Family = {
  family: 'claimCount',
  skill: "Check a student's claim about the number of axes of a figure (error detection).",
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = pickFigure(r, LETTER_SHAPE_DESIGN, (s) => s.axisCount <= 6);
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    const truthful = r() < 0.4;
    const deltas = [-2, -1, 1, 2, poly.length - sym.axisCount].filter((d) => d !== 0 && sym.axisCount + d >= 0);
    const claimed = truthful || deltas.length === 0 ? sym.axisCount : sym.axisCount + pick(r, deltas);
    const right = claimed === sym.axisCount;
    return withFig(
      choiceQuestion({
        id,
        family: 'claimCount',
        difficulty,
        promptKey: k('q.claimCount'),
        promptParams: { n: claimed },
        options: YES_NO_OPTIONS,
        correctId: right ? 'yes' : 'no',
        explain: () => ({ messageKey: right ? k('fb.claimCount.yes') : k('fb.claimCount.no'), messageParams: { n: sym.axisCount, claimed } }),
        answerText: right ? 'yes' : 'no',
      }),
      foldFigure(poly),
    );
  },
};

const equalHalves: Geo4Family = {
  family: 'equalHalves',
  skill: 'A line that cuts a shape into two halves of equal area is not necessarily an axis of symmetry.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, ['rectangle', 'parallelogram', 'rhombus', 'square'] as const);
    const poly = turnedBy(r, familiarShape(kind, r), 90);
    const sym = analyzePolygon(poly);
    // Any line through the centre of a shape with a half turn cuts it into two halves of equal area.
    const diagonal = r() < 0.6;
    const start = int(r, 0, 1);
    const a = poly[start];
    const b = poly[start + 2];
    const deg = diagonal ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI : 90 * int(r, 0, 1);
    const isAxis = reflectionMatches(poly, sym.center, deg);
    return withFig(
      choiceQuestion({
        id,
        family: 'equalHalves',
        difficulty,
        promptKey: k('q.equalHalves'),
        noteKey: k('note.equalHalves'),
        options: YES_NO_OPTIONS,
        correctId: isAxis ? 'yes' : 'no',
        explain: () => ({ messageKey: isAxis ? k('fb.equalHalves.yes') : k('fb.equalHalves.no') }),
        answerText: isAxis ? 'yes' : 'no',
      }),
      makeFig({ polys: [polyOf(poly)], lines: [lineAt('line', sym.center, deg, radiusOf(poly) * 1.3, 'candidate')], folds: standardFolds(sym.center, radiusOf(poly) * 1.35) }),
    );
  },
};

export const REFLECTION_FAMILIES: Geo4Family[] = [hasAxis, isAxisQ, countAxes, completeOne, selectAxes, mirrorPoint, completeTwo, drawAxes, equalHalves, foldCutCount, claimCount];

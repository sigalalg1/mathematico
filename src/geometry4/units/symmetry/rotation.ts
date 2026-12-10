/**
 * Rotation families (G4G-05): turn a figure about a marked centre over its original outline, decide which turns fit,
 * count the order of rotational symmetry over one full turn (the full turn counted once; order 1 means no turn but the full
 * turn), complete patterns on square and triangular grids with exact lattice turns, classify figures as reflection only,
 * rotation only, both or neither, and tell an ideal design from a photograph-like approximation.
 * Every answer is decided by the shared transformation engine (`src/geometry/transform`).
 */
import { setMarks, type Geo4Difficulty, type Geo4Family, type Geo4Question } from '../../question';
import {
  analyzeCells,
  analyzePolygon,
  closeUnder,
  layoutMotions,
  patternCenter,
  patternTurns,
  rotationMatches,
  triOrder,
  type Layout,
  type SymmetryClass,
  type Vec,
} from '../../../geometry/transform';
import { cellKey, type GridSpec } from '../../../geometry/grid/cells';
import { approximate } from '../../../geometry/transform/figures';
import { pt } from '../../../signedNumbers/plane/planeModel';
import { rat, toNumber } from '../../../signedNumbers/rational';
import type { SymFig } from '../../symFigure';
import { choiceQuestion, countQuestion, int, pick, pickFigure, poolFigure, shuffled, sk, turnedBy, unitKeys, withFig, degreeOptions, idOfAngle, type FigureGroup, type Rand } from './common';
import { completionEvaluator, encodeKeys, squareCompletion, squareFigure, triCompletion, triFigure, triRegion, type SquareOptions } from './completion';
import { makeFig, pointAt, polyOf, squarePoly, trianglePoly, v2 } from './draw';

const k = unitKeys('rotation');
const ALL_GROUPS: FigureGroup[] = ['letter', 'design', 'shape'];

/** Candidate turn sizes for questions: whole numbers of degrees that real designs use. */
const ANGLES = [30, 36, 45, 60, 72, 90, 120, 135, 144, 180, 240, 270, 300];

/** The figure drawn still (ghost outline) and turning (slider), with the centre marked. */
export function turnFigure(poly: Vec[], center: Vec): SymFig {
  return makeFig({ polys: [polyOf(poly, 'ghost'), polyOf(poly, 'shape', { turns: true })], points: [pointAt('center', center, 'center')], center: v2(center) });
}

// ------------------------------------------------------------------ does a stated turn fit?

const turnTest: Geo4Family = {
  family: 'turnTest',
  skill: 'Turn a figure about the marked centre by a stated angle: does it land exactly on its own outline?',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const wantFit = r() < 0.5;
    const base = pickFigure(r, difficulty === 'basic' ? ['letter', 'design', 'shape'] : ALL_GROUPS, (s) => (wantFit ? s.order > 1 : true));
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    const fitting = ANGLES.filter((a) => rotationMatches(poly, sym.center, a));
    const failing = ANGLES.filter((a) => !rotationMatches(poly, sym.center, a));
    const deg = wantFit && fitting.length > 0 ? pick(r, fitting) : pick(r, failing);
    // The engine decides: a stated turn fits when the turned outline is the same outline.
    const fits = rotationMatches(poly, sym.center, deg);
    return withFig(
      choiceQuestion({
        id,
        family: 'turnTest',
        difficulty,
        promptKey: k('q.turnTest'),
        promptParams: { deg },
        noteKey: k('note.turnTest'),
        options: [{ id: 'yes', labelKey: sk('opt.yes') }, { id: 'no', labelKey: sk('opt.no') }],
        correctId: fits ? 'yes' : 'no',
        explain: () => ({ messageKey: fits ? k('fb.turnTest.yes') : k('fb.turnTest.no'), messageParams: { deg, order: sym.order } }),
        answerText: fits ? 'yes' : 'no',
      }),
      turnFigure(poly, sym.center),
    );
  },
};

// ------------------------------------------------------------------ order of rotational symmetry

const orderCount: Geo4Family = {
  family: 'orderCount',
  skill: 'Count how many times a figure fits onto its outline in one full turn, counting the full turn once (order 1 = no turn symmetry).',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = pickFigure(r, difficulty === 'basic' ? ['letter', 'design', 'shape'] : ALL_GROUPS, (s) => s.order <= (difficulty === 'basic' ? 4 : 8));
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    return withFig(
      countQuestion({
        id,
        family: 'orderCount',
        difficulty,
        promptKey: k('q.orderCount'),
        noteKey: k('note.orderCount'),
        answer: sym.order,
        feedbackKey: sym.order === 1 ? k('fb.orderCount.one') : k('fb.orderCount.ok'),
        feedbackParams: { n: sym.order },
        mistakes: [
          { value: sym.order + 1, key: k('fb.orderCount.double'), params: { n: sym.order } },
          ...(sym.order === 1 ? [{ value: 0, key: k('fb.orderCount.zero'), params: { n: 1 } }] : []),
        ],
      }),
      turnFigure(poly, sym.center),
    );
  },
};

// ------------------------------------------------------------------ the four classes

const CLASSES: SymmetryClass[] = ['reflection', 'rotation', 'both', 'neither'];

const classify: Geo4Family = {
  family: 'classify',
  skill: 'Classify a design as reflection symmetry only, rotation symmetry only, both, or neither.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const want = pick(r, CLASSES);
    const base = pickFigure(r, difficulty === 'basic' ? ['letter', 'design'] : ALL_GROUPS, (s) => s.symmetryClass === want);
    const poly = turnedBy(r, base.poly, 30);
    const sym = analyzePolygon(poly);
    return withFig(
      choiceQuestion({
        id,
        family: 'classify',
        difficulty,
        promptKey: k('q.classify'),
        noteKey: k('note.classify'),
        options: CLASSES.map((c) => ({ id: c, labelKey: sk(`opt.class.${c}`) })),
        correctId: sym.symmetryClass,
        explain: () => ({ messageKey: k(`fb.classify.${sym.symmetryClass}`), messageParams: { axes: sym.axisCount, order: sym.order } }),
        answerText: sym.symmetryClass,
      }),
      turnFigure(poly, sym.center),
    );
  },
};

// ------------------------------------------------------------------ select all the turns that fit

const selectTurns: Geo4Family = {
  family: 'selectTurns',
  skill: 'Pick every turn (less than a full turn) that carries the figure onto itself; possibly none.',
  difficulties: ['intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = pickFigure(r, ALL_GROUPS, (s) => s.order <= 8);
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    const fitting = ANGLES.filter((a) => rotationMatches(poly, sym.center, a));
    const failing = ANGLES.filter((a) => !rotationMatches(poly, sym.center, a));
    const total = difficulty === 'advanced' ? 8 : 6;
    const angles = shuffled(r, [...shuffled(r, fitting).slice(0, Math.min(fitting.length, total - 2)), ...shuffled(r, failing)].slice(0, total)).sort((a, b) => a - b);
    const ids = angles.map(idOfAngle);
    const correct = angles.filter((a) => rotationMatches(poly, sym.center, a)).map(idOfAngle);
    return {
      id,
      family: 'selectTurns',
      difficulty,
      promptKey: k('q.selectTurns'),
      noteKey: k('note.selectTurns'),
      symFigure: turnFigure(poly, sym.center),
      response: { type: 'multi', options: degreeOptions(angles), columns: 4 },
      evaluate: (value) => {
        const tokens = value === '' ? [] : value.split(',');
        if (tokens.some((x) => !ids.includes(x))) return { correct: false, messageKey: sk('fb.invalid') };
        const chosen = tokens;
        const same = chosen.length === correct.length && correct.every((x) => chosen.includes(x));
        const missing = correct.filter((x) => !chosen.includes(x)).length;
        const extra = chosen.filter((x) => !correct.includes(x)).length;
        return {
          correct: same,
          messageKey: same ? k('fb.selectTurns.ok') : missing > 0 && extra > 0 ? k('fb.selectTurns.both') : missing > 0 ? k('fb.selectTurns.missing') : k('fb.selectTurns.extra'),
          messageParams: { order: sym.order },
          marks: setMarks(chosen, correct),
        };
      },
      solution: [...correct].sort().join(','),
      answerText: correct.length === 0 ? '0' : correct.map((x) => `${x.slice(1)}°`).join(', '),
    };
  },
};

// ------------------------------------------------------------------ turn the figure with the slider

const turnToMatch: Geo4Family = {
  family: 'turnToMatch',
  skill: 'Turn the figure about its centre (slider with snap steps or step buttons) until it fits its own outline, using a turn other than the full turn.',
  difficulties: ['intermediate', 'advanced'],
  response: 'turn',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = pickFigure(r, difficulty === 'intermediate' ? ['design', 'shape', 'letter'] : ALL_GROUPS, (s) => s.order >= 2 && s.order <= 8);
    const poly = turnedBy(r, base.poly, 45);
    const sym = analyzePolygon(poly);
    const step = sym.order === 5 ? 12 : 15;
    const solution = Math.round(sym.rotations[0]);
    return {
      id,
      family: 'turnToMatch',
      difficulty,
      promptKey: k('q.turnToMatch'),
      noteKey: k('note.turnToMatch'),
      symFigure: turnFigure(poly, sym.center),
      response: { type: 'turn', step },
      evaluate: (value) => {
        if (!/^\d{1,3}$/.test(value) || Number(value) > 360) return { correct: false, messageKey: k('fb.turnToMatch.no'), messageParams: { deg: 0, order: sym.order } };
        const deg = Number(value);
        if (deg % 360 === 0) return { correct: false, messageKey: k('fb.turnToMatch.full'), messageParams: { deg, order: sym.order } };
        // Every turn that really fits is accepted, not only the smallest.
        const fits = rotationMatches(poly, sym.center, deg);
        return { correct: fits, messageKey: fits ? k('fb.turnToMatch.ok') : k('fb.turnToMatch.no'), messageParams: { deg, order: sym.order } };
      },
      solution: String(solution),
      answerText: `${solution}°`,
    };
  },
};

// ------------------------------------------------------------------ complete a pattern by a turn (square grid)

function squareTurnQuestion(id: string, difficulty: Geo4Difficulty, options: SquareOptions, r: Rand): Geo4Question {
  const task = squareCompletion(r, options);
  const keys = { ok: k('fb.complete.ok'), missing: k('fb.complete.missing'), extra: k('fb.complete.extra'), both: k('fb.complete.both'), invalid: k('fb.complete.invalid') };
  return {
    id,
    family: 'completeTurn',
    difficulty,
    promptKey: k(`q.completeTurn.${options.layout}`),
    noteKey: k('note.completeTurn'),
    symFigure: squareFigure(task),
    response: { type: 'symgrid', lattice: 'square', cols: task.grid.cols, rows: task.grid.rows, given: [...task.given].sort() },
    evaluate: completionEvaluator('square', task.full, task.given, keys),
    solution: encodeKeys(task.full, 'square'),
    answerText: String(task.full.size - task.given.size),
  };
}

const completeTurn: Geo4Family = {
  family: 'completeTurn',
  skill: 'Complete a pattern on a square grid so that it fits onto itself after a half turn or a quarter turn about the marked centre.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'symgrid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const layout: Layout = difficulty === 'basic' ? 'turn2' : pick(r, ['turn2', 'turn4'] as const);
    const size = difficulty === 'basic' ? 6 : 8;
    return squareTurnQuestion(id, difficulty, { layout, cols: size, rows: size, mode: difficulty === 'basic' ? 'oneSide' : 'orbits', density: layout === 'turn4' ? 0.14 : 0.18, minMissing: 3, maxMissing: layout === 'turn4' ? 20 : 12 }, r);
  },
};

// ------------------------------------------------------------------ complete a pattern by 60 / 120 / 180 degree turns (triangular grid)

const completeTri: Geo4Family = {
  family: 'completeTri',
  skill: 'Complete a pattern on a triangular grid so that it fits onto itself after turns of 60, 120 or 180 degrees about the marked point (exact lattice turns).',
  difficulties: ['intermediate', 'advanced'],
  response: 'symgrid',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const order = pick(r, difficulty === 'intermediate' ? ([2, 3] as const) : ([3, 6, 6] as const));
    const task = triCompletion(r, order, order === 6 ? { min: 12, max: 30 } : { min: 6, max: 24 });
    const keys = { ok: k('fb.complete.ok'), missing: k('fb.complete.missing'), extra: k('fb.complete.extra'), both: k('fb.complete.both'), invalid: k('fb.complete.invalid') };
    return {
      id,
      family: 'completeTri',
      difficulty,
      promptKey: k(`q.completeTri.${order}`),
      noteKey: k('note.completeTri'),
      symFigure: triFigure(task),
      response: { type: 'symgrid', lattice: 'tri', cols: 0, rows: 0, region: [...task.region].sort(), given: [...task.given].sort() },
      evaluate: completionEvaluator('tri', task.full, task.given, keys, task.region),
      solution: encodeKeys(task.full, 'tri'),
      answerText: String(task.full.size - task.given.size),
    };
  },
};

// ------------------------------------------------------------------ find the centre of a turn

const findCenter: Geo4Family = {
  family: 'findCenter',
  skill: 'Find the centre of rotation of a pattern of squares among four marked points (exact: only one point is a centre).',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = 9;
    const grid: GridSpec = { cols: n, rows: n };
    for (let attempt = 0; attempt < 500; attempt += 1) {
      // A pattern with a half turn (or a quarter turn) about a random point of the board.
      const cx = int(r, 3, 2 * n - 3);
      const cy = int(r, 3, 2 * n - 3);
      const center = pt(rat(cx, 2), rat(-cy, 2));
      const turns = difficulty === 'advanced' && r() < 0.4 ? 1 : 2;
      const seed = new Set<string>();
      for (let rr = 0; rr < n; rr += 1) for (let c = 0; c < n; c += 1) if (r() < 0.1) seed.add(cellKey(c, rr));
      if (seed.size < 2) continue;
      const cells = closeUnder(seed, [{ kind: 'rotate', center, turns }], grid);
      if (!cells || cells.size < 4 || cells.size > 30) continue;
      const mean = patternCenter(cells);
      if (patternTurns(cells, mean).length === 0) continue;
      const xs = toNumber(mean.x);
      const ys = toNumber(mean.y);
      // Decoys: points one step away, all on the half-grid, none a centre of a turn symmetry.
      const decoys = shuffled(r, [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2]] as const)
        .map(([dx, dy]) => pt(rat(Math.round((xs + dx / 2) * 2), 2), rat(Math.round((ys + dy / 2) * 2), 2)))
        .filter((p) => patternTurns(cells, p).length === 0)
        .slice(0, 3);
      if (decoys.length < 3) continue;
      const labels = ['A', 'B', 'C', 'D'];
      const four = shuffled(r, [mean, ...decoys]);
      const fig = makeFig({
        polys: [...cells].map((key) => squarePoly(key, 'shape')),
        points: four.map((p, i) => pointAt(labels[i], { x: toNumber(p.x), y: toNumber(p.y) }, 'point', labels[i])),
        grid: [0, -n, n, 0],
        box: [-0.4, -n - 0.4, n + 0.4, 0.4],
        pad: 0,
      });
      const optionPt = new Map(labels.map((l, i) => [l, four[i]]));
      const isCenter = (label: string) => patternTurns(cells, optionPt.get(label)!).length > 0;
      const correct = labels.find(isCenter)!;
      return withFig(
        choiceQuestion({
          id,
          family: 'findCenter',
          difficulty,
          promptKey: k('q.findCenter'),
          noteKey: k('note.findCenter'),
          options: labels.map((l) => ({ id: l, label: l })),
          correctId: correct,
          columns: 2,
          explain: (picked) => ({ messageKey: picked === correct ? k('fb.findCenter.ok') : k('fb.findCenter.no') }),
          answerText: correct,
        }),
        fig,
      );
    }
    throw new Error('findCenter: no pattern found');
  },
};

// ------------------------------------------------------------------ the order of a pattern on a square or triangular grid

const patternOrder: Geo4Family = {
  family: 'patternOrder',
  skill: 'Count the order of rotational symmetry of a pattern made of squares or of triangles (turns of 60 degrees on the triangular grid).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const triangular = difficulty === 'advanced' ? r() < 0.55 : r() < 0.3;
    if (triangular) {
      const order = pick(r, [1, 2, 3, 6] as const);
      for (let attempt = 0; attempt < 300; attempt += 1) {
        const task = order === 1 ? null : triCompletion(r, order, { min: 4, max: 24 });
        const cells = task ? task.full : new Set(shuffled(r, [...triRegion()]).slice(0, int(r, 3, 6)));
        const n = triOrder(cells);
        if (order !== 1 && n < order) continue;
        if (order === 1 && n !== 1) continue;
        return withFig(
          countQuestion({
            id,
            family: 'patternOrder',
            difficulty,
            promptKey: k('q.patternOrder.tri'),
            noteKey: k('note.patternOrder'),
            answer: n,
            feedbackKey: n === 1 ? k('fb.orderCount.one') : k('fb.patternOrder.tri'),
            feedbackParams: { n },
            mistakes: [{ value: n + 1, key: k('fb.orderCount.double'), params: { n } }],
          }),
          makeFig({ polys: [...cells].map((key) => trianglePoly(key, 'shape')), pad: 0.1 }),
        );
      }
      throw new Error('patternOrder: no triangular pattern');
    }
    const n = difficulty === 'intermediate' ? 6 : 8;
    const grid: GridSpec = { cols: n, rows: n };
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const layout = pick(r, ['turn2', 'turn4', 'none', 'v', 'vh'] as const);
      const seed = new Set<string>();
      for (let row = 0; row < n; row += 1) for (let c = 0; c < n; c += 1) if (r() < 0.2) seed.add(cellKey(c, row));
      const cells = layout === 'none' ? seed : closeUnder(seed, layoutMotions(layout, grid), grid);
      if (!cells || cells.size < 4 || cells.size > n * n * 0.6) continue;
      const order = analyzeCells(cells).order;
      return withFig(
        countQuestion({
          id,
          family: 'patternOrder',
          difficulty,
          promptKey: k('q.patternOrder.square'),
          noteKey: k('note.patternOrder'),
          answer: order,
          feedbackKey: order === 1 ? k('fb.orderCount.one') : k('fb.patternOrder.square'),
          feedbackParams: { n: order },
          mistakes: [{ value: order + 1, key: k('fb.orderCount.double'), params: { n: order } }],
        }),
        makeFig({ polys: [...cells].map((key) => squarePoly(key, 'shape')), box: [0, -n, n, 0], pad: 0.04, grid: [0, -n, n, 0] }),
      );
    }
    throw new Error('patternOrder: no square pattern');
  },
};

const patternClass: Geo4Family = {
  family: 'patternClass',
  skill: 'Classify a pattern of squares: reflection only, rotation only, both, or neither (decided from its axes and turns).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = 8;
    const grid: GridSpec = { cols: n, rows: n };
    const want = pick(r, CLASSES);
    const layouts: Record<SymmetryClass, Layout[] | 'none'> = { reflection: ['v', 'h', 'up', 'down'], rotation: ['turn2', 'turn4'], both: ['vh', 'diagonals'], neither: 'none' };
    for (let attempt = 0; attempt < 500; attempt += 1) {
      const pool = layouts[want];
      const seed = new Set<string>();
      for (let row = 0; row < n; row += 1) for (let c = 0; c < n; c += 1) if (r() < 0.2) seed.add(cellKey(c, row));
      const cells = pool === 'none' ? seed : closeUnder(seed, layoutMotions(pick(r, pool), grid), grid);
      if (!cells || cells.size < 5 || cells.size > 36) continue;
      const result = analyzeCells(cells);
      if (result.symmetryClass !== want) continue;
      return withFig(
        choiceQuestion({
          id,
          family: 'patternClass',
          difficulty,
          promptKey: k('q.classifyPattern'),
          noteKey: k('note.classify'),
          options: CLASSES.map((c) => ({ id: c, labelKey: sk(`opt.class.${c}`) })),
          correctId: result.symmetryClass,
          explain: () => ({ messageKey: k(`fb.classify.${result.symmetryClass}`), messageParams: { axes: result.axisCount, order: result.order } }),
          answerText: result.symmetryClass,
        }),
        makeFig({ polys: [...cells].map((key) => squarePoly(key, 'shape')), box: [0, -n, n, 0], pad: 0.04, grid: [0, -n, n, 0] }),
      );
    }
    throw new Error('patternClass: no pattern found');
  },
};

// ------------------------------------------------------------------ ideal design or photograph-like approximation

const IDEAL_DESIGNS = ['snowflake5', 'snowflake6', 'snowflake8', 'flower5', 'flower6', 'starfish', 'pinwheel3', 'pinwheel4', 'pinwheel6', 'butterfly', 'leaf'] as const;

const ideal: Geo4Family = {
  family: 'ideal',
  skill: 'Tell an ideal (exactly symmetric) design from a copy whose corners were moved a little, like a photograph of a real snowflake or butterfly.',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const base = poolFigure(r, 'design', pick(r, IDEAL_DESIGNS));
    const exact = turnedBy(r, base.poly, 30);
    const amount = difficulty === 'basic' ? 0.14 : difficulty === 'intermediate' ? 0.09 : 0.055;
    const rough = approximate(turnedBy(r, base.poly, 30), r, amount);
    const flip = r() < 0.5;
    const polys = flip ? [rough, exact] : [exact, rough];
    const results = polys.map((p) => analyzePolygon(p));
    // The engine decides which picture still has its symmetry: the one with more axes plus turns.
    const score = results.map((s) => s.axisCount + s.order);
    const correctIndex = score[0] >= score[1] ? 0 : 1;
    const ids = ['A', 'B'];
    return choiceQuestion({
      id,
      family: 'ideal',
      difficulty,
      promptKey: k('q.ideal'),
      noteKey: k('note.ideal'),
      options: ids.map((label, i) => ({ id: label, label, sym: makeFig({ polys: [polyOf(polys[i])] }) })),
      correctId: ids[correctIndex],
      columns: 2,
      explain: () => ({ messageKey: k('fb.ideal'), messageParams: { axes: results[correctIndex].axisCount, order: results[correctIndex].order } }),
      answerText: ids[correctIndex],
    });
  },
};

export const ROTATION_FAMILIES: Geo4Family[] = [turnTest, orderCount, classify, completeTurn, ideal, selectTurns, turnToMatch, findCenter, completeTri, patternOrder, patternClass];

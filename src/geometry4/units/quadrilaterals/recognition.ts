/**
 * Recognition families of the Quadrilaterals unit: name a quadrilateral, spot
 * rectangles and squares (any turn, thin, near-miss), sides and corners,
 * inclusion. Every answer comes from the exact facts of the lattice figure.
 */
import type { Geo4Family } from '../../question';
import { quadFacts, quadMemberships, type QuadFacts, type QuadKindName, type QuadName } from '../../exact';
import { placeFigures } from '../polygons/scenes';
import type { PolyFig } from '../polygons/shapes';
import { choiceQuestion, selectQuestion } from '../polygons/common';
import { makeLatticeQuad, shuffleOf, type LatticeKind, type LatticeQuad, type MakeOptions, type Rand } from './figures';
import { gridQuadScene, placeOnGrid, quadScene, sideId, sideName, VERTEX_LETTERS, pointId } from './scenes';
import { countOf, degreesAt, k, letterList, nameParam, selectOf, TRUE_FALSE, YES_NO } from './common';

const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length];
const ri = (r: Rand, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));
const turn = (r: Rand): number => r() * 360;

const ALL_INFO = { right: true, ticks: true, parallel: true } as const;

interface Msg {
  messageKey: string;
  messageParams?: Record<string, string | number>;
}

// ----------------------------------------------------------- rectangle or square

/** The three answers of `identifyRectSquare`. */
export const rectSquareAnswer = (facts: QuadFacts): 'square' | 'rectangle' | 'neither' => (facts.isSquare ? 'square' : facts.isRectangle ? 'rectangle' : 'neither');

const identifyRectSquare: Geo4Family = {
  family: 'identifyRectSquare',
  skill: 'Read the right-angle markers and equal-side ticks (any turn, thin rectangles, near-miss shapes) to tell a square, a rectangle that is not a square, and neither.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const basic = difficulty === 'basic';
    const roll = r();
    let q: LatticeQuad;
    if (roll < 0.28) q = makeLatticeQuad(r, 'square', { orientation: basic ? 'axis' : 'any' });
    else if (roll < 0.56) q = makeLatticeQuad(r, 'rectangle', basic ? { orientation: 'axis' } : { orientation: 'any', thin: r() < 0.4 });
    else {
      const kinds: LatticeKind[] = basic ? ['rhombus', 'parallelogram', 'trapezoid', 'kite'] : ['rhombus', 'parallelogram', 'parallelogram', 'rightTrapezoid', 'oneRight', 'kite'];
      const kind = pick(r, kinds);
      const opts: MakeOptions = basic ? { orientation: 'axis' } : { orientation: 'any', near: kind === 'parallelogram' || kind === 'rhombus' };
      q = makeLatticeQuad(r, kind, opts);
    }
    const answer = rectSquareAnswer(q.facts);
    return choiceQuestion({
      id,
      family: 'identifyRectSquare',
      difficulty,
      promptKey: k('q.identify'),
      noteKey: k('note.markings'),
      scene: quadScene(q.pts, { rotation: basic && r() < 0.5 ? 0 : turn(r), info: { right: true, ticks: true }, letters: false }),
      options: [
        { id: 'square', labelKey: k('opt.square') },
        { id: 'rectangle', labelKey: k('opt.rectangleOnly') },
        { id: 'neither', labelKey: k('opt.neither') },
      ],
      correctId: answer,
      explain: () => ({ messageKey: k(`fb.identify.${answer}`), messageParams: { n: q.facts.rightCorners.length } }),
      answerText: answer === 'square' ? '1' : answer === 'rectangle' ? '2' : '3',
    });
  },
};

// ----------------------------------------------------------- opposite and adjacent sides

const oppositeAdjacent: Geo4Family = {
  family: 'oppositeAdjacent',
  skill: 'Tap the side opposite to a named side, or all the sides next to it (adjacent), in a quadrilateral of any kind and turn.',
  difficulties: ['basic'],
  response: 'select',
  make: ({ random: r, id, difficulty }) => {
    const kind = pick(r, ['rectangle', 'square', 'parallelogram', 'trapezoid', 'rhombus', 'kite', 'other'] as const);
    const q = makeLatticeQuad(r, kind, { orientation: 'any' });
    const variant = r() < 0.5 ? 'opposite' : 'adjacent';
    const i = ri(r, 0, 3);
    const correctIds = variant === 'opposite' ? [sideId(i + 2, true)] : [sideId(i + 1, true), sideId(i + 3, true)];
    const own = sideId(i, true);
    return selectOf({
      id,
      family: 'oppositeAdjacent',
      difficulty,
      promptKey: k(`q.${variant}`),
      promptParams: { side: sideName(i) },
      noteKey: k('note.sidesTap'),
      scene: quadScene(q.pts, { rotation: turn(r), letters: true }),
      target: 'segment',
      selectable: [0, 1, 2, 3].map((s) => sideId(s, true)),
      max: variant === 'opposite' ? 1 : undefined,
      correctIds,
      okKey: k(`fb.sides.ok.${variant}`),
      okParams: { side: sideName(i), a: sideName(i + (variant === 'opposite' ? 2 : 1)), b: sideName(i + 3) },
      explain: (chosen): Msg => {
        if (chosen.includes(own)) return { messageKey: k('fb.sides.self'), messageParams: { side: sideName(i) } };
        return { messageKey: k(`fb.sides.wrong.${variant}`), messageParams: { side: sideName(i), a: sideName(i + (variant === 'opposite' ? 2 : 1)), b: sideName(i + 3) } };
      },
    });
  },
};

// ----------------------------------------------------------- count right angles / parallel pairs

const RIGHT_KINDS_BASIC: LatticeKind[] = ['rectangle', 'square', 'rightTrapezoid', 'parallelogram', 'trapezoid'];
const RIGHT_KINDS_MORE: LatticeKind[] = ['rectangle', 'square', 'rightTrapezoid', 'parallelogram', 'trapezoid', 'oneRight', 'rhombus', 'kite'];

const countRightAngles: Geo4Family = {
  family: 'countRightAngles',
  skill: 'Count the right angles of a quadrilateral drawn on a grid (0 to 4), including tilted figures and right trapezoids.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }) => {
    const basic = difficulty === 'basic';
    const kind = pick(r, basic ? RIGHT_KINDS_BASIC : RIGHT_KINDS_MORE);
    const q = makeLatticeQuad(r, kind, { orientation: basic ? 'axis' : r() < 0.5 ? 'tilt' : 'any', maxExtent: 8 });
    const pts = placeOnGrid(r, q.pts);
    const rights = q.facts.rightCorners;
    const marks = Object.fromEntries(rights.map((i) => [pointId(i, true), 'correct'])) as Record<string, 'correct'>;
    return countOf({
      id,
      family: 'countRightAngles',
      difficulty,
      promptKey: k('q.countRight'),
      noteKey: k('note.gridSteps'),
      scene: gridQuadScene(pts, { letters: true }),
      answer: rights.length,
      explain: () => (rights.length === 0 ? { messageKey: k('fb.countRight.none') } : { messageKey: k('fb.countRight.some'), messageParams: { n: rights.length, corners: letterList(rights) } }),
      marks,
    });
  },
};

const PAR_KINDS: LatticeKind[] = ['rectangle', 'square', 'parallelogram', 'rhombus', 'trapezoid', 'rightTrapezoid', 'kite', 'other'];

const countParallelPairs: Geo4Family = {
  family: 'countParallelPairs',
  skill: 'Count the pairs of parallel sides of a quadrilateral drawn on a grid (0, 1 or 2); exact, also for tilted figures.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }) => {
    const basic = difficulty === 'basic';
    const kind = pick(r, PAR_KINDS);
    const q = makeLatticeQuad(r, kind, { orientation: basic ? 'axis' : r() < 0.5 ? 'tilt' : 'any', maxExtent: 8 });
    const pts = placeOnGrid(r, q.pts);
    const pairs = q.facts.parallelPairs.flatMap((p, idx) => (p ? [`${sideName(idx)} ∥ ${sideName(idx + 2)}`] : []));
    return countOf({
      id,
      family: 'countParallelPairs',
      difficulty,
      promptKey: k('q.countParallel'),
      noteKey: k('note.parallelSteps'),
      scene: gridQuadScene(pts, { letters: true }),
      answer: q.facts.parallelPairCount,
      explain: () => (pairs.length === 0 ? { messageKey: k('fb.countParallel.none') } : { messageKey: k('fb.countParallel.some'), messageParams: { n: pairs.length, pairs: pairs.join(', ') } }),
    });
  },
};

// ----------------------------------------------------------- the most exact name

export const NAME_OPTIONS: QuadName[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid', 'kite', 'other'];

const NAME_PLANS: { kind: LatticeKind; opts: MakeOptions }[] = [
  { kind: 'square', opts: {} },
  { kind: 'rectangle', opts: {} },
  { kind: 'rectangle', opts: { thin: true } },
  { kind: 'rhombus', opts: {} },
  { kind: 'rhombus', opts: { near: true } },
  { kind: 'parallelogram', opts: {} },
  { kind: 'parallelogram', opts: { near: true } },
  { kind: 'trapezoid', opts: {} },
  { kind: 'rightTrapezoid', opts: {} },
  { kind: 'kite', opts: {} },
  { kind: 'other', opts: {} },
];

const quadName: Geo4Family = {
  family: 'quadName',
  skill: 'Choose the most exact name of a quadrilateral (square, rectangle, rhombus, parallelogram, trapezoid, kite or just a quadrilateral); inclusion is explained and a trapezoid has exactly one pair of parallel sides.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const plan = pick(r, NAME_PLANS);
    const advanced = difficulty === 'advanced';
    const q = makeLatticeQuad(r, plan.kind, { orientation: 'any', ...plan.opts, maxExtent: 7 });
    const scene = advanced ? gridQuadScene(placeOnGrid(r, q.pts), { letters: true }) : quadScene(q.pts, { rotation: turn(r), info: ALL_INFO, letters: false });
    const name = q.facts.name;
    return choiceQuestion({
      id,
      family: 'quadName',
      difficulty,
      promptKey: k(advanced ? 'q.nameGrid' : 'q.name'),
      noteKey: k('note.name'),
      scene,
      options: NAME_OPTIONS.map((n) => ({ id: n, labelKey: k(n === 'other' ? 'opt.justQuad' : `names.${n}`) })),
      columns: 2,
      correctId: name,
      explain: () => ({ messageKey: k(`fb.name.${name}`) }),
      answerText: String(NAME_OPTIONS.indexOf(name) + 1),
    });
  },
};

// ----------------------------------------------------------- select all figures of a kind

export type SelectMode = 'parallelogram' | 'rectangle' | 'rhombus' | 'trapezoid';
export const SELECT_MODES: SelectMode[] = ['parallelogram', 'rectangle', 'rhombus', 'trapezoid'];

export const inMode = (mode: SelectMode, facts: QuadFacts): boolean => {
  const m = quadMemberships(facts);
  return m[mode as QuadKindName];
};

const HITS: Record<SelectMode, LatticeKind[]> = {
  parallelogram: ['square', 'rectangle', 'rhombus', 'parallelogram'],
  rectangle: ['square', 'rectangle'],
  rhombus: ['square', 'rhombus'],
  trapezoid: ['trapezoid', 'rightTrapezoid'],
};
const MISSES: Record<SelectMode, LatticeKind[]> = {
  parallelogram: ['trapezoid', 'rightTrapezoid', 'kite', 'other'],
  rectangle: ['rhombus', 'parallelogram', 'rightTrapezoid', 'trapezoid', 'other', 'oneRight'],
  rhombus: ['rectangle', 'parallelogram', 'kite', 'trapezoid'],
  trapezoid: ['parallelogram', 'rectangle', 'rhombus', 'kite', 'other', 'square'],
};

const selectAllOfKind: Geo4Family = {
  family: 'selectAllOfKind',
  skill: 'Select ALL the parallelograms / rectangles / rhombi / trapezoids among six quadrilaterals; every square, rectangle and rhombus is a parallelogram and a trapezoid has exactly one pair of parallel sides.',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random: r, id, difficulty }) => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const mode = pick(r, SELECT_MODES);
      const hits = ri(r, 2, 3);
      const kinds: LatticeKind[] = [];
      for (let i = 0; i < hits; i += 1) kinds.push(pick(r, HITS[mode]));
      while (kinds.length < 6) kinds.push(pick(r, MISSES[mode]));
      const figs = shuffleOf(r, kinds).map((kind) => makeLatticeQuad(r, kind, { orientation: 'any', maxExtent: 6, near: kind === 'parallelogram' }));
      const truth = figs.map((f) => inMode(mode, f.facts));
      const total = truth.filter(Boolean).length;
      if (total < 1 || total > 4) continue;
      const polys: PolyFig[] = figs.map((f) => ({ kind: 'polygon', pts: f.pts, n: 4, convex: f.facts.convex, regular: false }));
      const { scene, ids } = placeFigures(r, polys);
      const correct = ids.filter((_, i) => truth[i]);
      const nameOfFig = (fig: string): QuadName => figs[ids.indexOf(fig)].facts.name;
      return selectQuestion({
        id,
        family: 'selectAllOfKind',
        difficulty,
        promptKey: k(`q.selectKind.${mode}`),
        noteKey: k(mode === 'trapezoid' ? 'note.trapezoid' : 'note.selectAllKinds'),
        scene,
        target: 'polygon',
        correctIds: correct,
        okKey: k(`fb.sel.${mode}.ok`),
        explain: (chosen) => {
          const extra = chosen.find((c) => !correct.includes(c));
          if (extra) return { messageKey: k(`fb.sel.${mode}.extra`), messageParams: { fig: extra, name: nameParam(nameOfFig(extra)) } };
          const missed = correct.find((c) => !chosen.includes(c)) ?? '';
          return { messageKey: k(`fb.sel.${mode}.missed`), messageParams: { fig: missed, name: nameParam(nameOfFig(missed)) } };
        },
      });
    }
    throw new Error('selectAllOfKind: could not build a figure set');
  },
};

// ----------------------------------------------------------- inclusion statements

export interface Statement {
  id: string;
  /** "Every <from> is a <to>" (all) or "some <from> is not a <to>" (someNot). */
  quantifier: 'all' | 'someNot';
  from: QuadKindName;
  to: QuadKindName;
  truth: boolean;
  level: 'basic' | 'intermediate';
}

/** The truth values are checked against an exhaustive search of lattice quadrilaterals in the tests. */
export const STATEMENTS: Statement[] = [
  { id: 'squareRect', quantifier: 'all', from: 'square', to: 'rectangle', truth: true, level: 'basic' },
  { id: 'rectSquare', quantifier: 'all', from: 'rectangle', to: 'square', truth: false, level: 'basic' },
  { id: 'someRectNotSquare', quantifier: 'someNot', from: 'rectangle', to: 'square', truth: true, level: 'basic' },
  { id: 'squareRhombus', quantifier: 'all', from: 'square', to: 'rhombus', truth: true, level: 'basic' },
  { id: 'rhombusSquare', quantifier: 'all', from: 'rhombus', to: 'square', truth: false, level: 'basic' },
  { id: 'rectRhombus', quantifier: 'all', from: 'rectangle', to: 'rhombus', truth: false, level: 'basic' },
  { id: 'rectParallelogram', quantifier: 'all', from: 'rectangle', to: 'parallelogram', truth: true, level: 'intermediate' },
  { id: 'parallelogramRect', quantifier: 'all', from: 'parallelogram', to: 'rectangle', truth: false, level: 'intermediate' },
  { id: 'rhombusParallelogram', quantifier: 'all', from: 'rhombus', to: 'parallelogram', truth: true, level: 'intermediate' },
  { id: 'squareParallelogram', quantifier: 'all', from: 'square', to: 'parallelogram', truth: true, level: 'intermediate' },
  { id: 'someRhombusNotSquare', quantifier: 'someNot', from: 'rhombus', to: 'square', truth: true, level: 'intermediate' },
  { id: 'parallelogramTrapezoid', quantifier: 'all', from: 'parallelogram', to: 'trapezoid', truth: false, level: 'intermediate' },
  { id: 'rectTrapezoid', quantifier: 'all', from: 'rectangle', to: 'trapezoid', truth: false, level: 'intermediate' },
  { id: 'trapezoidParallelogram', quantifier: 'all', from: 'trapezoid', to: 'parallelogram', truth: false, level: 'intermediate' },
];

const FROM_KIND: Record<QuadKindName, LatticeKind> = {
  square: 'square',
  rectangle: 'rectangle',
  rhombus: 'rhombus',
  parallelogram: 'parallelogram',
  trapezoid: 'trapezoid',
  kite: 'kite',
};

const inclusionStatement: Geo4Family = {
  family: 'inclusionStatement',
  skill: 'Decide whether a statement about how quadrilateral families include each other is true (a square is a rectangle; a rectangle is not always a square; a trapezoid has exactly one pair of parallel sides).',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const pool = STATEMENTS.filter((s) => difficulty === 'intermediate' || s.level === 'basic');
    const st = pick(r, pool);
    const q = makeLatticeQuad(r, FROM_KIND[st.from], { orientation: 'any', maxExtent: 7 });
    return choiceQuestion({
      id,
      family: 'inclusionStatement',
      difficulty,
      promptKey: k('q.statement'),
      promptParams: { text: `i18n:${k(`st.${st.id}.text`)}` },
      noteKey: k(st.to === 'trapezoid' || st.from === 'trapezoid' ? 'note.trapezoid' : 'note.statement'),
      scene: quadScene(q.pts, { rotation: turn(r), info: ALL_INFO, letters: false }),
      options: TRUE_FALSE,
      correctId: st.truth ? 'true' : 'false',
      explain: () => ({ messageKey: k(`st.${st.id}.why`) }),
      answerText: st.truth ? '1' : '2',
    });
  },
};

// ----------------------------------------------------------- is it really a rectangle / square (grid)

const CHECK_YES_RECT: LatticeKind[] = ['rectangle', 'rectangle', 'square'];
const CHECK_NO_RECT: LatticeKind[] = ['parallelogram', 'parallelogram', 'rightTrapezoid', 'rhombus', 'oneRight'];

export type CheckTarget = 'rectangle' | 'square';

const gridRectCheck: Geo4Family = {
  family: 'gridRectCheck',
  skill: 'On a grid with no markings, decide whether a figure is exactly a rectangle (or a square): near-rectangles with corners close to, but not exactly, 90 degrees are rejected.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const advanced = difficulty === 'advanced';
    const target: CheckTarget = r() < 0.7 ? 'rectangle' : 'square';
    const yes = r() < 0.5;
    const orientation = advanced || r() < 0.5 ? 'any' : 'tilt';
    let q: LatticeQuad;
    if (target === 'rectangle') {
      q = yes ? makeLatticeQuad(r, pick(r, CHECK_YES_RECT), { orientation, thin: advanced && r() < 0.4, maxExtent: 7 }) : makeLatticeQuad(r, pick(r, CHECK_NO_RECT), { orientation, near: true, maxExtent: 7 });
    } else {
      q = yes ? makeLatticeQuad(r, 'square', { orientation, maxExtent: 7 }) : makeLatticeQuad(r, pick(r, ['rectangle', 'rhombus'] as const), { orientation, near: true, maxExtent: 7 });
    }
    const pts = placeOnGrid(r, q.pts);
    const facts = quadFacts(pts)!;
    const verdict = target === 'rectangle' ? facts.isRectangle : facts.isSquare;
    const bad = [0, 1, 2, 3].find((i) => facts.cornerDot[i] !== 0);
    const marks = !verdict && bad !== undefined && !facts.isRectangle ? { [pointId(bad, true)]: 'wrong' as const } : undefined;
    return choiceQuestion({
      id,
      family: 'gridRectCheck',
      difficulty,
      promptKey: k(target === 'rectangle' ? 'q.checkRect' : 'q.checkSquare'),
      noteKey: k('note.exactCheck'),
      scene: gridQuadScene(pts, { letters: true }),
      options: YES_NO,
      correctId: verdict ? 'yes' : 'no',
      marks: () => marks,
      explain: () => {
        if (verdict) return { messageKey: k(`fb.check.${target}Yes`) };
        if (!facts.isRectangle && bad !== undefined) return { messageKey: k('fb.check.notRight'), messageParams: { v: VERTEX_LETTERS[bad], deg: degreesAt(pts, bad) } };
        return { messageKey: k('fb.check.notSquare') };
      },
      answerText: verdict ? '1' : '2',
    });
  },
};

// ----------------------------------------------------------- tap the right-angle corners

const tapRightCorners: Geo4Family = {
  family: 'tapRightCorners',
  skill: 'Tap every corner of a grid quadrilateral that is exactly a right angle (a rectangle has four, a right trapezoid two, some shapes only one).',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random: r, id, difficulty }) => {
    const kind = pick(r, ['rectangle', 'square', 'rightTrapezoid', 'rightTrapezoid', 'oneRight', 'oneRight'] as LatticeKind[]);
    const q = makeLatticeQuad(r, kind, { orientation: r() < 0.5 ? 'axis' : 'tilt', maxExtent: 7 });
    const pts = placeOnGrid(r, q.pts);
    const facts = quadFacts(pts)!;
    const correctIds = facts.rightCorners.map((i) => pointId(i, true));
    return selectOf({
      id,
      family: 'tapRightCorners',
      difficulty,
      promptKey: k('q.tapRight'),
      noteKey: k('note.gridSteps'),
      scene: gridQuadScene(pts, { letters: true }),
      target: 'point',
      selectable: [0, 1, 2, 3].map((s) => pointId(s, true)),
      correctIds,
      okKey: k('fb.tapRight.ok'),
      okParams: { n: correctIds.length, corners: letterList(facts.rightCorners) },
      explain: (chosen): Msg => {
        const extraId = chosen.find((c) => !correctIds.includes(c));
        if (extraId) {
          const i = VERTEX_LETTERS.indexOf(extraId);
          return { messageKey: k('fb.tapRight.extra'), messageParams: { v: extraId, deg: degreesAt(pts, i) } };
        }
        const missed = correctIds.find((c) => !chosen.includes(c)) ?? '';
        return { messageKey: k('fb.tapRight.missed'), messageParams: { v: missed, n: correctIds.length } };
      },
    });
  },
};

// ----------------------------------------------------------- spot the wrong claim

export type ClaimTarget = 'square' | 'rectangle' | 'rhombus' | 'parallelogram' | 'trapezoid';
export const CLAIM_TARGETS: ClaimTarget[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid'];

/** Figures that satisfy (hits) and nearly satisfy (misses) each claimed name. Whether the claim holds is always decided from the exact facts. */
const CLAIM_FIGURES: Record<ClaimTarget, { hits: LatticeKind[]; misses: LatticeKind[] }> = {
  square: { hits: ['square'], misses: ['rectangle', 'rhombus'] },
  rectangle: { hits: ['rectangle', 'square'], misses: ['parallelogram', 'rightTrapezoid', 'oneRight'] },
  rhombus: { hits: ['rhombus', 'square'], misses: ['parallelogram', 'kite', 'rectangle'] },
  parallelogram: { hits: ['parallelogram', 'rectangle', 'rhombus', 'square'], misses: ['trapezoid', 'rightTrapezoid', 'kite'] },
  trapezoid: { hits: ['trapezoid', 'rightTrapezoid'], misses: ['parallelogram', 'rectangle', 'rhombus', 'kite'] },
};

export const claimHolds = (target: ClaimTarget, f: QuadFacts): boolean => quadMemberships(f)[target];

/** Why a figure is not what the classmate says: a feedback suffix and its parameters. */
export function claimReason(target: ClaimTarget, f: QuadFacts): { key: string; params?: Record<string, number> } {
  switch (target) {
    case 'square':
      return f.isRectangle ? { key: 'notEqual' } : { key: 'notRight', params: { n: f.rightCorners.length } };
    case 'rectangle':
      return { key: 'notRight', params: { n: f.rightCorners.length } };
    case 'rhombus':
      return { key: 'notEqual' };
    case 'parallelogram':
      return { key: 'notParallel', params: { n: f.parallelPairCount } };
    case 'trapezoid':
      return f.parallelPairCount === 2 ? { key: 'twoPairs' } : { key: 'noPair' };
  }
}

const claimCheck: Geo4Family = {
  family: 'claimCheck',
  skill: 'A classmate names a figure ("this is a square", "this is a trapezoid"); decide from the exact facts of the figure, including near-misses, whether the classmate is right, and why not.',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }) => {
    const target = pick(r, CLAIM_TARGETS);
    const pool = CLAIM_FIGURES[target];
    const kind = r() < 0.45 ? pick(r, pool.hits) : pick(r, pool.misses);
    const q = makeLatticeQuad(r, kind, { orientation: 'any', maxExtent: 7, near: kind === 'parallelogram' || kind === 'rhombus' });
    const holds = claimHolds(target, q.facts);
    const reason = claimReason(target, q.facts);
    return choiceQuestion({
      id,
      family: 'claimCheck',
      difficulty,
      promptKey: k('q.claim'),
      promptParams: { who: `i18n:geometry4.names.n${ri(r, 0, 4)}`, what: `i18n:${k(`claim.${target}`)}` },
      noteKey: k(target === 'trapezoid' ? 'note.trapezoid' : 'note.claim'),
      scene: quadScene(q.pts, { rotation: turn(r), info: ALL_INFO, letters: false }),
      options: [
        { id: 'right', labelKey: k('opt.claimRight') },
        { id: 'wrong', labelKey: k('opt.claimWrong') },
      ],
      correctId: holds ? 'right' : 'wrong',
      explain: () => (holds ? { messageKey: k(`fb.claim.yes.${target}`) } : { messageKey: k(`fb.claim.no.${reason.key}`), messageParams: reason.params }),
      answerText: holds ? '1' : '2',
    });
  },
};

export const RECOGNITION_FAMILIES: Geo4Family[] = [
  identifyRectSquare,
  oppositeAdjacent,
  countRightAngles,
  countParallelPairs,
  inclusionStatement,
  quadName,
  selectAllOfKind,
  gridRectCheck,
  tapRightCorners,
  claimCheck,
];

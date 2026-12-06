/** Basic and intermediate families: recognising, counting, naming and selecting polygons. */
import type { Geo4Family } from '../../question';
import {
  NAME_SIDES,
  choiceQuestion,
  countQuestion,
  figureReason,
  k,
  nameOption,
  selectQuestion,
  YES_NO,
  type Feedback,
} from './common';
import { LETTERS, markedQuadScene, placeFigures, singleFigureScene, thumbScene } from './scenes';
import {
  NON_POLYGON_KINDS,
  classifyQuad,
  makeNonPolygon,
  makePolygon,
  makeQuad,
  pick,
  ri,
  shuffle,
  type Fig,
  type NonPolygonKind,
  type PolyFig,
  type PolyStyle,
  type QuadKind,
  type Rand,
} from './shapes';

const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** A polygon figure of `n` sides, with a style suited to the level. */
function polygonFor(random: Rand, n: number, level: 'basic' | 'intermediate' | 'advanced', allowDent = true): PolyFig {
  const dentOk = allowDent && n >= 4;
  const styles: PolyStyle[] = level === 'basic' ? ['regular', 'convex', 'convex'] : level === 'intermediate' ? ['regular', 'convex', 'convex', ...(dentOk ? (['concave', 'concave'] as PolyStyle[]) : [])] : ['convex', ...(dentOk ? (['concave', 'concave'] as PolyStyle[]) : [])];
  return makePolygon(random, n, pick(random, styles));
}

const polyFigure = (pts: { x: number; y: number }[], regular = false): PolyFig => ({ kind: 'polygon', pts, n: pts.length, convex: true, regular });

// ----------------------------------------------------------------- is it a polygon

const isPolygon: Geo4Family = {
  family: 'isPolygon',
  skill: 'Decide whether a single figure is a polygon (closed, straight sides, no crossing), including irregular and dented polygons.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const poly = random() < 0.5;
    const fig: Fig = poly
      ? polygonFor(random, ri(random, 3, difficulty === 'basic' ? 6 : 8), difficulty)
      : makeNonPolygon(random, pick(random, NON_POLYGON_KINDS));
    const scene = singleFigureScene(random, fig);
    const reason = figureReason(fig);
    return choiceQuestion({
      id,
      family: 'isPolygon',
      difficulty,
      promptKey: k('q.isPolygon'),
      scene,
      options: YES_NO,
      correctId: poly ? 'yes' : 'no',
      explain: () => reason,
      marks: (picked) => (picked === null || fig.kind === 'apart' ? undefined : { fig: (picked === 'yes') === poly ? 'correct' : 'wrong' }),
      answerText: poly ? '✓' : '✕',
    });
  },
};

// ----------------------------------------------------------------- counting

function countFamily(what: 'sides' | 'vertices'): Geo4Family {
  const name = what === 'sides' ? 'countSides' : 'countVertices';
  return {
    family: name,
    skill: what === 'sides' ? 'Count the sides of a rotated polygon, including irregular and dented ones.' : 'Count the vertices (corners) of a rotated polygon, including irregular and dented ones.',
    difficulties: ['basic', 'intermediate'],
    response: 'count',
    make: ({ random, id, difficulty }) => {
      const n = difficulty === 'basic' ? ri(random, 3, 6) : ri(random, 5, 8);
      const fig = polygonFor(random, n, difficulty);
      return countQuestion({
        id,
        family: name,
        difficulty,
        promptKey: k(what === 'sides' ? 'q.countSides' : 'q.countVertices'),
        scene: singleFigureScene(random, fig),
        answer: n,
        okKey: k(what === 'sides' ? 'fb.countSidesOk' : 'fb.countVerticesOk'),
        wrongKey: k(what === 'sides' ? 'fb.countSides' : 'fb.countVertices'),
        params: { n },
        marks: { fig: 'correct' },
      });
    },
  };
}

// ----------------------------------------------------------------- naming

function nameChoices(random: Rand, n: number): number[] {
  // The three closest other names: the likeliest confusions.
  const near = range(3, 8)
    .filter((m) => m !== n)
    .sort((a, b) => Math.abs(a - n) - Math.abs(b - n) || a - b)
    .slice(0, 3);
  return shuffle(random, [n, ...near]);
}

const nameFromFigure: Geo4Family = {
  family: 'nameFromFigure',
  skill: 'Name a polygon from the number of its sides (triangle … octagon), also when it is irregular or has an inward corner.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const n = difficulty === 'basic' ? ri(random, 3, 6) : ri(random, 3, 8);
    const fig = polygonFor(random, n, difficulty);
    return choiceQuestion({
      id,
      family: 'nameFromFigure',
      difficulty,
      promptKey: k('q.nameFromFigure'),
      scene: singleFigureScene(random, fig),
      options: nameChoices(random, n).map(nameOption),
      columns: 2,
      correctId: `n${n}`,
      explain: () => ({ messageKey: k(`fb.name.n${n}`) }),
      marks: (picked) => (picked === null ? undefined : { fig: picked === `n${n}` ? 'correct' : 'wrong' }),
      answerText: String(n),
    });
  },
};

const nameFromNumber: Geo4Family = {
  family: 'nameFromNumber',
  skill: 'Give the name of a polygon from its number of sides (no figure).',
  difficulties: ['basic'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const n = pick(random, NAME_SIDES);
    return choiceQuestion({
      id,
      family: 'nameFromNumber',
      difficulty,
      promptKey: k('q.nameFromNumber'),
      promptParams: { n },
      options: nameChoices(random, n).map(nameOption),
      columns: 2,
      correctId: `n${n}`,
      explain: () => ({ messageKey: k(`fb.name.n${n}`) }),
      answerText: String(n),
    });
  },
};

// ----------------------------------------------------------------- select one type

const selectType: Geo4Family = {
  family: 'selectType',
  skill: 'Tap the polygon with a named number of sides among four different polygons.',
  difficulties: ['basic'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const counts = shuffle(random, range(3, 7)).slice(0, 4);
    const want = pick(random, counts);
    const figs = counts.map((n) => polygonFor(random, n, 'basic'));
    const { scene, ids } = placeFigures(random, figs);
    const target = ids[counts.indexOf(want)];
    return selectQuestion({
      id,
      family: 'selectType',
      difficulty,
      promptKey: k(`q.selectType.n${want}`),
      scene,
      target: 'polygon',
      max: 1,
      correctIds: [target],
      okKey: k('fb.selectTypeOk'),
      okParams: { want },
      explain: (chosen) => {
        const fig = chosen[0];
        return fig && ids.includes(fig)
          ? { messageKey: k('fb.selectType'), messageParams: { fig, count: counts[ids.indexOf(fig)], want } }
          : { messageKey: k('fb.selectOne') };
      },
    });
  },
};

// ----------------------------------------------------------------- select all polygons

const selectAllPolygons: Geo4Family = {
  family: 'selectAllPolygons',
  skill: 'Select ALL the polygons in a mixed set of figures (irregular, dented, open and self-crossing ones).',
  difficulties: ['intermediate', 'advanced'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const advanced = difficulty === 'advanced';
    const polyCount = ri(random, 2, advanced ? 4 : 3);
    const figs: Fig[] = [];
    for (let i = 0; i < polyCount; i += 1) figs.push(polygonFor(random, ri(random, 3, advanced ? 8 : 7), advanced ? 'advanced' : 'intermediate'));
    const kinds: NonPolygonKind[] = ['open', 'crossing'];
    for (let i = polyCount; i < 6; i += 1) figs.push(makeNonPolygon(random, i === polyCount ? kinds[ri(random, 0, 1)] : pick(random, kinds)));
    const order = shuffle(random, figs);
    const { scene, ids } = placeFigures(random, order);
    const correct = ids.filter((_, i) => order[i].kind === 'polygon');
    const figOf = (fig: string): Fig | undefined => order[ids.indexOf(fig)];
    return selectQuestion({
      id,
      family: 'selectAllPolygons',
      difficulty,
      promptKey: k('q.selectAllPolygons'),
      noteKey: k('note.selectAll'),
      scene,
      target: 'polygon',
      correctIds: correct,
      okKey: k('fb.sa.ok'),
      explain: (chosen) => {
        const extra = chosen.find((c) => !correct.includes(c));
        if (extra) {
          const f = figOf(extra);
          return { messageKey: k(`fb.sa.not.${f?.kind === 'crossing' ? 'crossing' : 'open'}`), messageParams: { fig: extra } };
        }
        const missed = correct.find((c) => !chosen.includes(c));
        const f = missed ? figOf(missed) : undefined;
        if (missed && f?.kind === 'polygon' && !f.convex) return { messageKey: k('fb.sa.missedDent'), messageParams: { fig: missed } };
        return { messageKey: k('fb.sa.missed'), messageParams: { fig: missed ?? '' } };
      },
    });
  },
};

// ----------------------------------------------------------------- select all with N sides

const selectAllSides: Geo4Family = {
  family: 'selectAllSides',
  skill: 'Select ALL the polygons that have a given number of sides among six mixed polygons.',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const want = ri(random, 3, 7);
    const matches = ri(random, 1, 3);
    const others = shuffle(random, range(3, 8).filter((n) => n !== want));
    const counts: number[] = shuffle(random, [...Array<number>(matches).fill(want), ...Array.from({ length: 6 - matches }, (_, i) => others[i % others.length])]);
    const figs = counts.map((n) => polygonFor(random, n, 'intermediate'));
    const { scene, ids } = placeFigures(random, figs);
    const correct = ids.filter((_, i) => counts[i] === want);
    return selectQuestion({
      id,
      family: 'selectAllSides',
      difficulty,
      promptKey: k('q.selectAllSides'),
      promptParams: { n: want },
      noteKey: k('note.selectAll'),
      scene,
      target: 'polygon',
      correctIds: correct,
      okKey: k('fb.ss.ok'),
      okParams: { n: want },
      explain: (chosen): Feedback => {
        const extra = chosen.find((c) => !correct.includes(c));
        if (extra) return { messageKey: k('fb.ss.extra'), messageParams: { fig: extra, count: counts[ids.indexOf(extra)] ?? 0, want } };
        const missed = correct.find((c) => !chosen.includes(c)) ?? '';
        return { messageKey: k('fb.ss.missed'), messageParams: { fig: missed, want } };
      },
    });
  },
};

// ----------------------------------------------------------------- select polygons with an inward corner

const selectConcave: Geo4Family = {
  family: 'selectConcave',
  skill: 'Select ALL polygons that have a corner pointing inward; they are still polygons.',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const dents = ri(random, 1, 3);
    const figs: PolyFig[] = [];
    for (let i = 0; i < 6; i += 1) {
      const n = ri(random, 4, 6);
      figs.push(makePolygon(random, n, i < dents ? 'concave' : pick(random, ['convex', 'regular'] as PolyStyle[])));
    }
    const order = shuffle(random, figs);
    const { scene, ids } = placeFigures(random, order);
    const correct = ids.filter((_, i) => !order[i].convex);
    return selectQuestion({
      id,
      family: 'selectConcave',
      difficulty,
      promptKey: k('q.selectConcave'),
      noteKey: k('note.selectAll'),
      scene,
      target: 'polygon',
      correctIds: correct,
      okKey: k('fb.cv.ok'),
      explain: (chosen) => {
        const extra = chosen.find((c) => !correct.includes(c));
        if (extra) return { messageKey: k('fb.cv.extra'), messageParams: { fig: extra } };
        return { messageKey: k('fb.cv.missed'), messageParams: { fig: correct.find((c) => !chosen.includes(c)) ?? '' } };
      },
    });
  },
};

// ----------------------------------------------------------------- which one is a polygon

const whichIsPolygon: Geo4Family = {
  family: 'whichIsPolygon',
  skill: 'Choose the one polygon among four figures: three non-polygons (open, crossing, curved, disconnected) and one irregular or dented polygon.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const poly = polygonFor(random, ri(random, 4, 7), difficulty === 'advanced' ? 'advanced' : 'intermediate');
    const kinds = shuffle(random, NON_POLYGON_KINDS).slice(0, 3);
    const figs: Fig[] = shuffle(random, [poly, ...kinds.map((kind) => makeNonPolygon(random, kind))]);
    const options = figs.map((fig, i) => ({ id: `o${i}`, label: LETTERS[i], scene: thumbScene(random, fig) }));
    const correctId = `o${figs.indexOf(poly)}`;
    return choiceQuestion({
      id,
      family: 'whichIsPolygon',
      difficulty,
      promptKey: k('q.whichIsPolygon'),
      options,
      columns: 2,
      correctId,
      explain: (picked) => (picked === null ? figureReason(poly) : figureReason(figs[Number(picked.slice(1))])),
      answerText: LETTERS[figs.indexOf(poly)],
    });
  },
};

// ----------------------------------------------------------------- verbal description

const verbalDescription: Geo4Family = {
  family: 'verbalDescription',
  skill: 'Pick the figure that matches a verbal description (number of sides, inward or outward corners).',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const mode = pick(random, ['plain', 'dent', 'noDent'] as const);
    const n = mode === 'plain' ? ri(random, 3, 7) : ri(random, 4, 6);
    const other = (excl: number[]) => pick(random, range(4, 7).filter((m) => !excl.includes(m)));
    // Each entry: [sides, concave]
    let specs: [number, boolean][];
    if (mode === 'plain') {
      const counts = shuffle(random, range(3, 7).filter((m) => m !== n)).slice(0, 3);
      specs = [[n, random() < 0.3 && n >= 4], ...counts.map((m): [number, boolean] => [m, random() < 0.3 && m >= 4])];
    } else {
      const dent = mode === 'dent';
      const m1 = other([n]);
      const m2 = other([n, m1]);
      specs = [[n, dent], [n, !dent], [m1, dent], [m2, !dent]];
    }
    const figs = specs.map(([s, concave]) => makePolygon(random, s, concave ? 'concave' : pick(random, ['convex', 'regular'] as PolyStyle[])));
    const order = shuffle(random, figs.map((_, i) => i));
    const placedFigs = order.map((i) => figs[i]);
    const { scene, ids } = placeFigures(random, placedFigs);
    const target = ids[order.indexOf(0)];
    return selectQuestion({
      id,
      family: 'verbalDescription',
      difficulty,
      promptKey: k(`q.verbal.${mode}`),
      promptParams: { n },
      scene,
      target: 'polygon',
      max: 1,
      correctIds: [target],
      okKey: k('fb.verbalOk'),
      explain: (chosen): Feedback => {
        const fig = chosen[0];
        if (!fig || !ids.includes(fig)) return { messageKey: k('fb.selectOne') };
        const f = placedFigs[ids.indexOf(fig)];
        if (f.n !== n) return { messageKey: k('fb.verbal.sides'), messageParams: { fig, count: f.n, n } };
        return { messageKey: k(mode === 'dent' ? 'fb.verbal.needDent' : 'fb.verbal.needNoDent'), messageParams: { fig } };
      },
    });
  },
};

// ----------------------------------------------------------------- sides vs vertices

const sidesAndVertices: Geo4Family = {
  family: 'sidesAndVertices',
  skill: 'Use the fact that a polygon has as many vertices as sides, given a name or only one of the two numbers.',
  difficulties: ['intermediate'],
  response: 'count',
  make: ({ random, id, difficulty }) => {
    const variant = pick(random, ['vertToSides', 'sideToVert', 'nameToSides', 'nameToVertices'] as const);
    const n = ri(random, 3, 8);
    const promptKey = variant.startsWith('name') ? k(`q.${variant}.n${n}`) : k(`q.${variant}`);
    return countQuestion({
      id,
      family: 'sidesAndVertices',
      difficulty,
      promptKey,
      promptParams: variant.startsWith('name') ? undefined : { n },
      answer: n,
      okKey: k('fb.svOk'),
      wrongKey: k('fb.sv'),
      params: { n },
    });
  },
};

// ----------------------------------------------------------------- squares and rectangles

const OTHER_QUADS: QuadKind[] = ['rhombus', 'parallelogram', 'trapezoid', 'kite'];

const squareRect: Geo4Family = {
  family: 'squareRect',
  skill: 'Use tick marks and right-angle markers to tell a square, a rectangle that is not a square, and another quadrilateral.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: ({ random, id, difficulty }) => {
    const roll = random();
    const kind: QuadKind = roll < 0.25 ? 'square' : roll < 0.5 ? 'rectangle' : pick(random, OTHER_QUADS);
    const pts = makeQuad(random, kind);
    const truth = classifyQuad(pts);
    if (truth !== kind) throw new Error(`generated ${kind} classified as ${truth}`);
    const correctId = kind === 'square' ? 'square' : kind === 'rectangle' ? 'rectangle' : 'neither';
    return choiceQuestion({
      id,
      family: 'squareRect',
      difficulty,
      promptKey: k('q.squareRect'),
      noteKey: k('note.marks'),
      scene: markedQuadScene(pts, kind, random() * 360),
      options: [
        { id: 'square', labelKey: k('opt.square') },
        { id: 'rectangle', labelKey: k('opt.rectangleOnly') },
        { id: 'neither', labelKey: k('opt.neither') },
      ],
      correctId,
      explain: () => ({ messageKey: k(`fb.quad.${kind}`) }),
      answerText: kind === 'square' ? '1' : kind === 'rectangle' ? '2' : '3',
    });
  },
};

const selectRectSquare: Geo4Family = {
  family: 'selectRectSquare',
  skill: 'Select ALL the rectangles (or ALL the squares) among six quadrilaterals; every square is also a rectangle.',
  difficulties: ['intermediate'],
  response: 'select',
  make: ({ random, id, difficulty }) => {
    const mode = random() < 0.6 ? 'rectangle' : 'square';
    const kinds: QuadKind[] = [];
    if (mode === 'rectangle') {
      const hits = ri(random, 1, 3);
      for (let i = 0; i < hits; i += 1) kinds.push(i === 0 && random() < 0.5 ? 'square' : 'rectangle');
      while (kinds.length < 6) kinds.push(pick(random, OTHER_QUADS));
    } else {
      const hits = ri(random, 1, 2);
      for (let i = 0; i < hits; i += 1) kinds.push('square');
      kinds.push('rectangle');
      while (kinds.length < 6) kinds.push(pick(random, [...OTHER_QUADS, 'rectangle'] as QuadKind[]));
    }
    const order = shuffle(random, kinds);
    const figs: PolyFig[] = order.map((kind) => polyFigure(makeQuad(random, kind), kind === 'square'));
    const truth = figs.map((f) => classifyQuad(f.pts));
    const { scene, ids } = placeFigures(random, figs);
    const isHit = (kind: string) => (mode === 'rectangle' ? kind === 'rectangle' || kind === 'square' : kind === 'square');
    const correct = ids.filter((_, i) => isHit(truth[i]));
    return selectQuestion({
      id,
      family: 'selectRectSquare',
      difficulty,
      promptKey: k(mode === 'rectangle' ? 'q.selectRectangles' : 'q.selectSquares'),
      noteKey: k('note.selectAll'),
      scene,
      target: 'polygon',
      correctIds: correct,
      okKey: k(mode === 'rectangle' ? 'fb.rs.okRect' : 'fb.rs.okSquare'),
      explain: (chosen) => {
        const extra = chosen.find((c) => !correct.includes(c));
        if (extra) {
          const wasRect = ['rectangle'].includes(truth[ids.indexOf(extra)]);
          return { messageKey: k(mode === 'rectangle' ? 'fb.rs.notRect' : wasRect ? 'fb.rs.rectNotSquare' : 'fb.rs.notSquare'), messageParams: { fig: extra } };
        }
        const missed = correct.find((c) => !chosen.includes(c)) ?? '';
        const wasSquare = truth[ids.indexOf(missed)] === 'square';
        return { messageKey: k(mode === 'rectangle' ? (wasSquare ? 'fb.rs.squareIsRect' : 'fb.rs.missedRect') : 'fb.rs.missedSquare'), messageParams: { fig: missed } };
      },
    });
  },
};

export const RECOGNITION_FAMILIES: Geo4Family[] = [
  isPolygon,
  countFamily('sides'),
  countFamily('vertices'),
  nameFromFigure,
  nameFromNumber,
  selectType,
  selectAllPolygons,
  selectAllSides,
  selectConcave,
  whichIsPolygon,
  verbalDescription,
  sidesAndVertices,
  squareRect,
  selectRectSquare,
];


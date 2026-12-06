import { areAdjacent, segmentKey, type Pt } from '../../math';
import type { Geo4Family } from '../../question';
import type { GeoScene } from '../../scene';
import { alsoTrueFor, type ConceptId } from './concepts';
import { conceptScene, defKey, explainKey, KINDS, nameKey } from './families1';
import {
  between,
  chance,
  dotsClearOfOtherLines,
  intIn,
  letters,
  midPointOf,
  otherLetters,
  pick,
  placeLabels,
  plus,
  polygonSegments,
  randomPolygon,
  retry,
  shuffle,
  unit,
  inStage,
  type Rand,
} from './helpers';
import { K, choiceQuestion, matchQuestion, selectQuestion, withLetters, type MatchPair } from './makers';
import {
  angleFig,
  figureScene,
  lineFig,
  makeFigure,
  pickAngle,
  rayFig,
  segmentFig,
  twoLinesFig,
  type FigureKind,
} from './scenes';
import { diagonalFig, fenceFig, shadedFig, triangleFig } from './shapes';

// ------------------------------------------------------------ is it a polygon?

const polygonFeedback = (kind: FigureKind): string => (kind === 'convex' || kind === 'concave' ? `${K}.fb.poly.isPolygon` : `${K}.fb.poly.${kind}`);

const isPolygon: Geo4Family = {
  family: 'isPolygon',
  skill: 'Choose the figure that is (or is not) a polygon',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const hard = ctx.difficulty !== 'basic';
    const negative = chance(r);
    const polyKind = (): FigureKind => (hard && chance(r, 0.4) ? 'concave' : 'convex');
    const nonKinds: FigureKind[] = hard ? ['open', 'circle', 'crossing'] : ['open', 'circle'];
    let kinds: FigureKind[];
    if (!negative) kinds = [polyKind(), ...nonKinds];
    else kinds = [...Array.from({ length: nonKinds.length }, polyKind), pick(r, nonKinds)];
    kinds = shuffle(r, kinds);
    const figs = kinds.map((k) => makeFigure(r, k, { margin: 46 }));
    const options = withLetters(figs.map((f, i) => ({ id: `o${i}`, scene: figureScene(f) })));
    const correctIndex = figs.findIndex((f) => f.isPolygon !== negative);
    return choiceQuestion(ctx, {
      family: 'isPolygon',
      promptKey: negative ? `${K}.ask.polygonNo` : `${K}.ask.polygonYes`,
      options,
      correct: `o${correctIndex}`,
      columns: 2,
      why: (chosen) => polygonFeedback(figs[Number(chosen.slice(1))].kind),
      ok: negative ? polygonFeedback(figs[correctIndex].kind) : `${K}.fb.poly.yes`,
    });
  },
};

const CELLS: Pt[] = [{ x: 10, y: 10 }, { x: 170, y: 10 }, { x: 10, y: 170 }, { x: 170, y: 170 }];
const CELL_IDS = ['A', 'B', 'C', 'D'];

const selectAllPolygons: Geo4Family = {
  family: 'selectAllPolygons',
  skill: 'Tap all the polygons among four figures (open, curved and self-crossing figures are not polygons)',
  difficulties: ['intermediate', 'advanced'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const advanced = ctx.difficulty === 'advanced';
    const count = intIn(r, 1, 3);
    const polyKinds: FigureKind[] = Array.from({ length: count }, () => (advanced && chance(r, 0.5) ? 'concave' : 'convex'));
    const nonPool: FigureKind[] = advanced ? ['open', 'circle', 'crossing'] : ['open', 'circle', 'crossing'];
    const nons: FigureKind[] = Array.from({ length: 4 - count }, () => pick(r, nonPool));
    if (!nons.some((k) => k !== 'circle')) nons[0] = pick(r, ['open', 'crossing'] as FigureKind[]);
    const kinds = shuffle(r, [...polyKinds, ...nons]);
    const figs = kinds.map((k) => makeFigure(r, k, { size: 140, margin: 16 }));
    const scene: GeoScene = { points: [], polygons: [], circles: [] };
    figs.forEach((f, i) => {
      const part = figureScene(f, CELL_IDS[i], CELLS[i]);
      scene.points.push(...part.points.map((p) => ({ ...p, id: `${CELL_IDS[i]}${p.id}` })));
      const fix = (v: string) => `${CELL_IDS[i]}${v}`;
      for (const poly of part.polygons ?? []) scene.polygons!.push({ ...poly, vertices: poly.vertices.map(fix) });
      scene.circles!.push(...(part.circles ?? []));
    });
    const correct = figs.map((f, i) => (f.isPolygon ? CELL_IDS[i] : null)).filter((x): x is string => x !== null);
    return selectQuestion(ctx, {
      family: 'selectAllPolygons',
      promptKey: `${K}.ask.tapAllPolygons`,
      noteKey: `${K}.note.selectAll`,
      scene,
      target: 'polygon',
      correctIds: correct,
      ok: `${K}.fb.polys.ok`,
      wrong: (chosen) => {
        const bad = chosen.map((id) => figs[CELL_IDS.indexOf(id)]).find((f) => f && !f.isPolygon);
        return bad ? polygonFeedback(bad.kind) : `${K}.fb.polys.missing`;
      },
      answerText: correct.join(', '),
    });
  },
};

// ------------------------------------------------------------ diagonals

/** Adds a decoy: a segment from a vertex to the middle of a side that does not touch it. Not a diagonal. */
function addDecoy(r: Rand, scene: GeoScene, names: string[], pts: Pt[], mName: string, avoid: string[]): string {
  const n = names.length;
  for (let tries = 0; tries < 30; tries += 1) {
    const v = intIn(r, 0, n - 1);
    const side = intIn(r, 0, n - 1);
    if (side === v || (side + 1) % n === v) continue;
    const id = segmentKey(names[v], mName);
    if (avoid.includes(names[v])) continue;
    const m = midPointOf(pts[side], pts[(side + 1) % n], between(r, 0.42, 0.58));
    scene.points.push({ id: mName, ...m, label: mName });
    scene.segments!.push({ id, a: names[v], b: mName });
    return id;
  }
  throw new Error('labels: no decoy placed');
}

function diagonalFigure(r: Rand, n: number, shown: number, withDecoy: boolean) {
  return retry(120, () => {
    const pts = randomPolygon(r, n, 'convex', { margin: 62, minSide: 72 });
    const names = letters(r, n);
    const scene = polygonSegments(pts, names);
    const all: [number, number][] = [];
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) if (!areAdjacent(n, i, j)) all.push([i, j]);
    const chosen = shuffle(r, all).slice(0, shown);
    const diagonals = chosen.map(([i, j]) => {
      const id = segmentKey(names[i], names[j]);
      scene.segments!.push({ id, a: names[i], b: names[j] });
      return id;
    });
    let decoy: string | null = null;
    if (withDecoy) {
      const [mName] = otherLetters(r, names, 1);
      decoy = addDecoy(r, scene, names, pts, mName, []);
      // Keep the decoy clearly different from any diagonal that leaves the same vertex.
      const d = scene.segments![scene.segments!.length - 1];
      const dv = pts[names.indexOf(d.a)];
      const dm = scene.points.find((p) => p.id === d.b)!;
      for (const id of diagonals) {
        const seg = scene.segments!.find((s) => s.id === id)!;
        if (seg.a === d.a || seg.b === d.a) {
          const other = pts[names.indexOf(seg.a === d.a ? seg.b : seg.a)];
          const cosine = ((dm.x - dv.x) * (other.x - dv.x) + (dm.y - dv.y) * (other.y - dv.y)) / (Math.hypot(dm.x - dv.x, dm.y - dv.y) * Math.hypot(other.x - dv.x, other.y - dv.y));
          if (cosine > Math.cos((16 * Math.PI) / 180)) return null;
        }
      }
    }
    return { scene: placeLabels(scene), names, pts, diagonals, decoy };
  }, 'polygon with diagonals');
}

const diagonalSelect: Geo4Family = {
  family: 'diagonalSelect',
  skill: 'Tap the diagonal among sides and a segment that ends in the middle of a side',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 4, 6);
    const fig = diagonalFigure(r, n, 1, n >= 5 || chance(r, 0.6));
    const sides = new Set(fig.names.map((a, i) => segmentKey(a, fig.names[(i + 1) % n])));
    return selectQuestion(ctx, {
      family: 'diagonalSelect',
      promptKey: `${K}.ask.tapDiagonal`,
      scene: fig.scene,
      target: 'segment',
      max: 1,
      correctIds: fig.diagonals,
      ok: `${K}.fb.diag.ok`,
      wrong: (chosen) => (chosen.some((id) => sides.has(id)) ? `${K}.fb.diag.side` : `${K}.fb.diag.notVertex`),
      answerText: fig.diagonals[0].replace('-', ''),
    });
  },
};

const allDiagonals: Geo4Family = {
  family: 'allDiagonals',
  skill: 'Tap all the diagonals drawn in a polygon (sides and a mid-side segment are distractors)',
  difficulties: ['advanced'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 5, 6);
    const fig = diagonalFigure(r, n, intIn(r, 2, 3), chance(r, 0.7));
    const sides = new Set(fig.names.map((a, i) => segmentKey(a, fig.names[(i + 1) % n])));
    return selectQuestion(ctx, {
      family: 'allDiagonals',
      promptKey: `${K}.ask.tapAllDiagonals`,
      noteKey: `${K}.note.selectAll`,
      scene: fig.scene,
      target: 'segment',
      correctIds: fig.diagonals,
      ok: `${K}.fb.diag.ok`,
      wrong: (chosen) => (chosen.some((id) => sides.has(id)) ? `${K}.fb.diag.side` : chosen.some((id) => !fig.diagonals.includes(id)) ? `${K}.fb.diag.notVertex` : `${K}.fb.diag.missing`),
      answerText: fig.diagonals.map((d) => d.replace('-', '')).join(', '),
    });
  },
};

const sideOrDiagonal: Geo4Family = {
  family: 'sideOrDiagonal',
  skill: 'Say whether the segment joining two named points is a side, a diagonal, or neither',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const advanced = ctx.difficulty === 'advanced';
    const n = intIn(r, 4, 6);
    const answer = advanced ? pick(r, ['side', 'diagonal', 'neither'] as const) : pick(r, ['side', 'diagonal'] as const);
    const built = retry(80, () => {
      const pts = randomPolygon(r, n, 'convex', { margin: 62, minSide: 72 });
      const names = letters(r, n);
      const scene = polygonSegments(pts, names);
      let seg: string;
      if (answer === 'side') {
        const i = intIn(r, 0, n - 1);
        seg = names[i] + names[(i + 1) % n];
        if (chance(r)) seg = [...seg].reverse().join('');
      } else if (answer === 'diagonal') {
        const pair = retry(60, () => {
          const i = intIn(r, 0, n - 1);
          const j = intIn(r, 0, n - 1);
          return i === j || areAdjacent(n, i, j) ? null : [i, j];
        }, 'diagonal');
        seg = names[pair[0]] + names[pair[1]];
      } else {
        const [m] = otherLetters(r, names, 1);
        const v = intIn(r, 0, n - 1);
        const side = (v + intIn(r, 1, n - 2)) % n;
        const mid = midPointOf(pts[side], pts[(side + 1) % n], between(r, 0.4, 0.6));
        scene.points.push({ id: m, ...mid, label: m });
        seg = names[v] + m;
      }
      return { scene: placeLabels(scene), seg };
    });
    const options = [{ id: 'side', labelKey: `${K}.option.side` }, { id: 'diagonal', labelKey: `${K}.option.diagonal` }, ...(advanced ? [{ id: 'neither', labelKey: `${K}.option.neither` }] : [])];
    return choiceQuestion(ctx, {
      family: 'sideOrDiagonal',
      promptKey: advanced ? `${K}.ask.sideOrDiagonalNeither` : `${K}.ask.sideOrDiagonal`,
      promptParams: { seg: built.seg },
      scene: built.scene,
      options,
      correct: answer,
      columns: advanced ? 3 : 2,
      why: () => `${K}.fb.sd.${answer}`,
    });
  },
};

// ---------------------------------------------------------- perimeter and area

type PaFigure = 'perimeter' | 'area' | 'diagonal';
const paScene = (r: Rand, f: PaFigure): GeoScene => (f === 'perimeter' ? fenceFig(r) : f === 'area' ? shadedFig(r) : diagonalFig(r));
const PA: PaFigure[] = ['perimeter', 'area', 'diagonal'];

const perimeterAreaPicture: Geo4Family = {
  family: 'perimeterAreaPicture',
  skill: 'Choose the drawing that shows the perimeter (or the area)',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const target = pick(r, ['perimeter', 'area'] as const);
    const options = withLetters(shuffle(r, PA).map((f) => ({ id: f, scene: paScene(r, f) })));
    return choiceQuestion(ctx, {
      family: 'perimeterAreaPicture',
      promptKey: `${K}.ask.which.${target}`,
      options,
      correct: target,
      columns: 3,
      why: (chosen) => `${K}.fb.pa.${chosen}`,
    });
  },
};

const perimeterAreaWord: Geo4Family = {
  family: 'perimeterAreaWord',
  skill: 'Name what a picture shows: perimeter (path around), area (inside) or diagonal',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const shown = pick(r, PA);
    return choiceQuestion(ctx, {
      family: 'perimeterAreaWord',
      promptKey: `${K}.ask.whatShown.${shown}`,
      scene: paScene(r, shown),
      options: shuffle(r, PA).map((f) => ({ id: f, labelKey: nameKey(f) })),
      correct: shown,
      columns: 3,
      why: () => `${K}.fb.pa.${shown}`,
    });
  },
};

// ------------------------------------------------------------ lines in a diagram

const OFFSETS = (r: Rand): number => pickAngle(r);

/** Three named lines: a parallel (or perpendicular) pair, plus a third that crosses at a clearly different angle. */
function pairAndOne(r: Rand, relation: 'parallel' | 'perpendicular') {
  return retry(200, () => {
    const names = letters(r, 6);
    const pair = twoLinesFig(r, relation, { names: names.slice(0, 4) as [string, string, string, string], defer: true });
    const scene: GeoScene = { ...pair.scene, points: [...pair.scene.points], lines: [...pair.scene.lines!] };
    const dir = pair.directions[0] + OFFSETS(r);
    const c = { x: between(r, 130, 190), y: between(r, 130, 190) };
    const u = unit(dir);
    const a = plus(c, u, -between(r, 45, 65));
    const b = plus(c, u, between(r, 45, 65));
    if (!inStage(a, 34) || !inStage(b, 34)) return null;
    scene.points.push({ id: names[4], ...a, label: names[4] }, { id: names[5], ...b, label: names[5] });
    scene.lines!.push({ id: segmentKey(names[4], names[5]), a: names[4], b: names[5] });
    if (!dotsClearOfOtherLines(scene)) return null;
    return { scene: placeLabels(scene), pair: [pair.ids[0], pair.ids[1]], all: scene.lines!.map((l) => l.id) };
  }, 'three lines');
}

const pickPair = (relation: 'parallel' | 'perpendicular'): Geo4Family => ({
  family: relation === 'parallel' ? 'pickParallel' : 'pickPerpendicular',
  skill: `Tap the two ${relation} lines among three lines`,
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const fig = pairAndOne(ctx.random, relation);
    return selectQuestion(ctx, {
      family: relation === 'parallel' ? 'pickParallel' : 'pickPerpendicular',
      promptKey: `${K}.ask.pick.${relation}`,
      noteKey: `${K}.note.selectTwo`,
      scene: fig.scene,
      target: 'line',
      max: 2,
      correctIds: fig.pair,
      ok: `${K}.fb.pickOk.${relation}`,
      wrong: () => `${K}.fb.pick.${relation}`,
      answerText: fig.pair.map((id) => id.replace('-', '')).join(', '),
    });
  },
});

/** Four named lines: a given line, 1–2 lines parallel (or perpendicular) to it, and decoys at other angles. */
function lineSet(r: Rand, relation: 'parallel' | 'perpendicular') {
  return retry(8000, () => {
    const targets = intIn(r, 1, 2);
    const phi = r() * 360;
    const special = relation === 'parallel' ? phi + 90 : phi;
    const dirs: { dir: number; role: 'given' | 'target' | 'decoy' }[] = [{ dir: phi, role: 'given' }];
    for (let i = 0; i < targets; i += 1) dirs.push({ dir: relation === 'parallel' ? phi : phi + 90, role: 'target' });
    // One decoy keeps the other classic confusion (perpendicular instead of parallel, or the reverse); the rest are oblique.
    const decoyDirs: number[] = [special];
    decoyDirs.forEach((dir) => dirs.push({ dir, role: 'decoy' }));
    const names = letters(r, dirs.length * 2);
    const order = shuffle(r, dirs);
    const scene: GeoScene = { points: [], lines: [] };
    const centres: Pt[] = [];
    order.forEach((d, i) => {
      const c = { x: between(r, 100, 220), y: between(r, 100, 220) };
      centres.push(c);
      const u = unit(d.dir);
      scene.points.push({ id: names[2 * i], ...plus(c, u, -between(r, 38, 52)), label: names[2 * i] }, { id: names[2 * i + 1], ...plus(c, u, between(r, 38, 52)), label: names[2 * i + 1] });
      scene.lines!.push({ id: segmentKey(names[2 * i], names[2 * i + 1]), a: names[2 * i], b: names[2 * i + 1] });
    });
    if (scene.points.some((p) => !inStage(p, 32))) return null;
    if (!dotsClearOfOtherLines(scene, 16)) return null;
    // Parallel lines must be clearly separate lines.
    for (let i = 0; i < order.length; i += 1) {
      for (let j = i + 1; j < order.length; j += 1) {
        if (Math.abs(((order[i].dir - order[j].dir + 540) % 180) - 90) > 89.9) {
          const u = unit(order[i].dir);
          const dx = centres[j].x - centres[i].x;
          const dy = centres[j].y - centres[i].y;
          if (Math.abs(dx * u.y - dy * u.x) < 42) return null;
        }
      }
    }
    const ids = scene.lines!.map((l) => l.id);
    const given = ids[order.findIndex((d) => d.role === 'given')];
    const correct = ids.filter((_, i) => order[i].role === 'target');
    return { scene: placeLabels(scene), given, correct, ids };
  }, 'line set');
}

const givenFamily = (relation: 'parallel' | 'perpendicular'): Geo4Family => ({
  family: relation === 'parallel' ? 'parallelToGiven' : 'perpendicularToGiven',
  skill: `Tap all the lines ${relation} to a given line (others cross at other angles)`,
  difficulties: ['advanced'],
  response: 'select',
  make: (ctx) => {
    const fig = lineSet(ctx.random, relation);
    return selectQuestion(ctx, {
      family: relation === 'parallel' ? 'parallelToGiven' : 'perpendicularToGiven',
      promptKey: `${K}.ask.given.${relation}`,
      promptParams: { line: fig.given.replace('-', '') },
      noteKey: `${K}.note.selectAll`,
      scene: fig.scene,
      target: 'line',
      correctIds: fig.correct,
      ok: `${K}.fb.given.ok`,
      wrong: (chosen) => (chosen.includes(fig.given) ? `${K}.fb.given.self` : `${K}.fb.given.${relation}`),
      answerText: fig.correct.map((id) => id.replace('-', '')).join(', '),
    });
  },
});

// ------------------------------------------------------ advanced reasoning

const FIGURE_CONCEPTS: ConceptId[] = ['segment', 'ray', 'line', 'rightAngle', 'acuteAngle', 'obtuseAngle', 'polygon', 'parallel', 'perpendicular', 'intersecting'];
const NEAR: Partial<Record<ConceptId, ConceptId[]>> = {
  segment: ['ray', 'line'],
  ray: ['segment', 'line'],
  line: ['segment', 'ray'],
  rightAngle: ['acuteAngle', 'obtuseAngle'],
  acuteAngle: ['rightAngle', 'obtuseAngle'],
  obtuseAngle: ['rightAngle', 'acuteAngle'],
  parallel: ['perpendicular', 'intersecting'],
  perpendicular: ['parallel', 'diagonal'],
  intersecting: ['parallel', 'perpendicular'],
  polygon: ['diagonal', 'perimeter', 'area'],
};

function namedFigure(r: Rand, c: ConceptId): GeoScene {
  const [a, b, d] = letters(r, 3);
  switch (c) {
    case 'segment':
      return segmentFig(r, [a, b]);
    case 'ray':
      return rayFig(r, [a, b]);
    case 'line':
      return lineFig(r, [a, b]);
    case 'rightAngle':
      return angleFig(r, 90, { names: [b, a, d], marker: 'right' });
    case 'acuteAngle':
      return angleFig(r, between(r, 30, 68), { names: [b, a, d] });
    case 'obtuseAngle':
      return angleFig(r, between(r, 116, 150), { names: [b, a, d] });
    default:
      return conceptScene(r, c);
  }
}

const definitionOfShown: Geo4Family = {
  family: 'definitionOfShown',
  skill: 'Choose the definition that describes the figure shown',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const target = pick(r, FIGURE_CONCEPTS);
    const scene = retry(40, () => namedFigure(r, target));
    const banned = alsoTrueFor(target);
    const near = (NEAR[target] ?? []).filter((c) => !banned.includes(c));
    const rest = shuffle(r, (['point', 'line', 'segment', 'ray', 'angle', 'polygon', 'parallel', 'perpendicular', 'intersecting', 'diagonal', 'perimeter', 'area'] as ConceptId[]).filter((c) => !banned.includes(c) && !near.includes(c)));
    const distractors = [...near, ...rest].slice(0, 3);
    const options = shuffle(r, [target, ...distractors]).map((c) => ({ id: c, labelKey: defKey(c) }));
    return choiceQuestion(ctx, {
      family: 'definitionOfShown',
      promptKey: `${K}.ask.whichDefinition`,
      scene,
      options,
      correct: target,
      columns: 1,
      why: () => explainKey(target),
      answerText: target,
    });
  },
};

const STATEMENTS: { id: string; truth: boolean }[] = [
  { id: 'rayTwoEndpoints', truth: false },
  { id: 'lineNoEndpoints', truth: true },
  { id: 'segmentTwoEndpoints', truth: true },
  { id: 'perpIsIntersecting', truth: true },
  { id: 'intersectingAllPerp', truth: false },
  { id: 'parallelMeet', truth: false },
  { id: 'diagonalIsSide', truth: false },
  { id: 'triangleNoDiagonal', truth: true },
  { id: 'rightBiggerAcute', truth: true },
  { id: 'armLength', truth: false },
  { id: 'rotateRight', truth: true },
  { id: 'circlePolygon', truth: false },
  { id: 'areaIsAround', truth: false },
  { id: 'polygonClosed', truth: true },
  { id: 'vertexMeet', truth: true },
  { id: 'rectangleRight', truth: true },
  { id: 'pentagonSix', truth: false },
  { id: 'equilateralThree', truth: true },
  { id: 'isoscelesScalene', truth: false },
  { id: 'perimeterBoundary', truth: true },
  { id: 'obtuseSmaller', truth: false },
  { id: 'pointHasSize', truth: false },
];

const judgeStatement: Geo4Family = {
  family: 'judgeStatement',
  skill: 'Decide whether a statement about a concept is true or false',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const wanted = chance(r);
    const s = pick(r, STATEMENTS.filter((x) => x.truth === wanted));
    return choiceQuestion(ctx, {
      family: 'judgeStatement',
      promptKey: `${K}.stmt.${s.id}.text`,
      noteKey: `${K}.note.trueFalse`,
      options: [{ id: 'true', labelKey: `${K}.option.true` }, { id: 'false', labelKey: `${K}.option.false` }],
      correct: s.truth ? 'true' : 'false',
      columns: 2,
      why: () => `${K}.stmt.${s.id}.why`,
    });
  },
};

const correctAngleClaim: Geo4Family = {
  family: 'correctAngleClaim',
  skill: 'A student misnamed an angle: choose the correct kind',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const real = pick(r, KINDS);
    const claim = pick(r, KINDS.filter((k) => k !== real));
    const scene = real === 'right' ? angleFig(r, 90) : angleFig(r, real === 'acute' ? between(r, 25, 66) : between(r, 116, 160));
    return choiceQuestion(ctx, {
      family: 'correctAngleClaim',
      promptKey: `${K}.ask.claimAngle.${claim}`,
      scene,
      options: KINDS.map((k) => ({ id: k, labelKey: nameKey(`${k}Angle`) })),
      correct: real,
      columns: 3,
      why: () => `${K}.fb.angle.${real}`,
    });
  },
};

const NAMES_BY_SIDES = ['triangle', 'quadrilateral', 'pentagon', 'hexagon'];
const correctShapeClaim: Geo4Family = {
  family: 'correctShapeClaim',
  skill: 'A student misnamed a polygon: choose the correct name',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 3, 6);
    const kind: FigureKind = n >= 4 && chance(r, 0.4) ? 'concave' : 'convex';
    const fig = makeFigure(r, kind, { n, margin: 44 });
    const claimN = n === 3 ? 4 : n === 6 ? 5 : n + (chance(r) ? 1 : -1);
    return choiceQuestion(ctx, {
      family: 'correctShapeClaim',
      promptKey: `${K}.ask.claimShape.${NAMES_BY_SIDES[claimN - 3]}`,
      scene: figureScene(fig),
      options: NAMES_BY_SIDES.map((name) => ({ id: name, labelKey: `${K}.shape.${name}` })),
      correct: NAMES_BY_SIDES[n - 3],
      columns: 2,
      why: () => `${K}.fb.shape.${NAMES_BY_SIDES[n - 3]}`,
    });
  },
};

// ------------------------------------------------------- matching shapes

const matchPolygonName: Geo4Family = {
  family: 'matchPolygonName',
  skill: 'Match the names triangle, quadrilateral, pentagon, hexagon to figures',
  difficulties: ['intermediate', 'advanced'],
  response: 'match',
  make: (ctx) => {
    const r = ctx.random;
    const count = ctx.difficulty === 'advanced' ? 4 : 3;
    const names = shuffle(r, NAMES_BY_SIDES).slice(0, count);
    const pairs: MatchPair[] = names.map((name) => {
      const n = NAMES_BY_SIDES.indexOf(name) + 3;
      const fig = makeFigure(r, n >= 4 && chance(r, 0.3) ? 'concave' : 'convex', { n, margin: 46 });
      return { id: name, left: { labelKey: `${K}.shape.${name}` }, right: { scene: figureScene(fig) }, explain: `${K}.fb.shape.${name}` };
    });
    return matchQuestion(ctx, { family: 'matchPolygonName', promptKey: `${K}.ask.matchPolygonName`, noteKey: `${K}.note.match`, pairs });
  },
};

const matchTriangleSides: Geo4Family = {
  family: 'matchTriangleSides',
  skill: 'Match equilateral, isosceles (not equilateral) and scalene triangles using equal-side marks',
  difficulties: ['advanced'],
  response: 'match',
  make: (ctx) => {
    const kinds = ['equilateral', 'isosceles', 'scalene'] as const;
    const pairs: MatchPair[] = kinds.map((k) => ({
      id: k,
      left: { labelKey: `${K}.tri.${k}.name` },
      right: { scene: triangleFig(ctx.random, k, 'sides').scene },
      explain: `${K}.fb.tri.${k}`,
    }));
    return matchQuestion(ctx, { family: 'matchTriangleSides', promptKey: `${K}.ask.matchTriangleSides`, noteKey: `${K}.note.matchTicks`, pairs });
  },
};

const matchTriangleAngles: Geo4Family = {
  family: 'matchTriangleAngles',
  skill: 'Match acute, right and obtuse triangles to drawings',
  difficulties: ['advanced'],
  response: 'match',
  make: (ctx) => {
    const kinds = ['acute', 'right', 'obtuse'] as const;
    const pairs: MatchPair[] = kinds.map((k) => ({
      id: k,
      left: { labelKey: `${K}.tri.${k}.name` },
      right: { scene: triangleFig(ctx.random, k, 'angles').scene },
      explain: `${K}.fb.tri.${k}`,
    }));
    return matchQuestion(ctx, { family: 'matchTriangleAngles', promptKey: `${K}.ask.matchTriangleAngles`, noteKey: `${K}.note.match`, pairs });
  },
};

export const FAMILIES_2: Geo4Family[] = [
  isPolygon,
  selectAllPolygons,
  diagonalSelect,
  allDiagonals,
  sideOrDiagonal,
  perimeterAreaPicture,
  perimeterAreaWord,
  pickPair('parallel'),
  pickPair('perpendicular'),
  givenFamily('parallel'),
  givenFamily('perpendicular'),
  definitionOfShown,
  judgeStatement,
  correctAngleClaim,
  correctShapeClaim,
  matchPolygonName,
  matchTriangleSides,
  matchTriangleAngles,
];


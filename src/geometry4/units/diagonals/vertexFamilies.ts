import { pickRandom, randomInt } from '../../../utils/seededRandom';
import { areAdjacent, diagonalsFromVertex } from '../../math';
import { encodeIds, type ChoiceOption, type FamilyContext, type Geo4Difficulty, type Geo4Family } from '../../question';
import { choiceEvaluator, countEvaluator, drawEvaluator, namesOf, selectEvaluator, textOption, type ChoiceSpec } from './grading';
import {
  buildScene,
  concavePolygon,
  diagonalSegment,
  diagonalsOf,
  makePolygon,
  placementOf,
  shuffle,
  sidesOf,
  untilLegible,
  type Poly,
  type PolyShape,
  type Random,
} from './geometry';

/**
 * G4G-01 additions to the diagonals unit: concave polygons at the middle level, every diagonal of ONE vertex
 * (select, count, draw, compare), the vertices that are not neighbours of a vertex, and drawing the diagonals of
 * two vertices without counting a shared diagonal twice. All answers come from the vertex lists, never from a formula.
 */
const K = (s: string) => `g4g01.${s}`;
const FB = (s: string) => K(`fb.${s}`);
const base = ({ id, difficulty }: FamilyContext): { id: string; difficulty: Geo4Difficulty } => ({ id, difficulty });
const pickN = <T>(random: Random, items: readonly T[], k: number): T[] => shuffle(random, items).slice(0, k);
const IRREGULAR: PolyShape[] = ['irregular', 'irregular', 'regular'];

/** Convex (regular or irregular) or, sometimes, dented polygon; tilted about half of the time. */
function anyPolygon(random: Random, ns: readonly number[], dentChance = 0.3): Poly {
  const n = pickRandom(random, ns);
  const rotation = random() < 0.5 ? 'tilted' : 'upright';
  if (random() < dentChance) return makePolygon(random, { n, shape: 'concave', rotation });
  return makePolygon(random, { n, shape: pickRandom(random, IRREGULAR), rotation });
}

const orderedPair = (random: Random, ids: readonly string[]): [string, string] => {
  const [a, b] = pickN(random, ids, 2);
  return [a, b];
};

// -------------------------------------------------------------- intermediate

const concaveSelectAll: Geo4Family = {
  family: 'concave-select-all',
  skill: 'In a polygon with a dent, select all the diagonals among the drawn segments (a diagonal that runs outside the polygon counts; sides do not).',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = concavePolygon(random, [4, 5, 5, 6]);
      const all = diagonalsOf(poly);
      const outside = all.filter((k) => placementOf(poly, k) !== 'inside');
      const k = poly.ids.length === 4 ? 2 : poly.ids.length === 5 ? 3 : 4;
      const first = pickRandom(random, outside);
      const diags = [first, ...shuffle(random, all.filter((key) => key !== first))].slice(0, k);
      return { poly, diags, scene: buildScene(poly, { asSides: true, segments: diags.map((d) => diagonalSegment(d)) }) };
    }, 200);
    return {
      ...base(ctx),
      family: 'concave-select-all',
      promptKey: K('q.concaveSelect'),
      noteKey: K('note.concaveSelect'),
      scene: built.scene,
      response: { type: 'select', target: 'segment' },
      evaluate: selectEvaluator({
        correct: built.diags,
        sides: sidesOf(built.poly),
        okKey: FB('concSel.ok'),
        sideKey: FB('concSel.side'),
        missingKey: FB('concSel.missing'),
      }),
      solution: encodeIds(built.diags),
      answerText: namesOf(built.diags),
    };
  },
};

const selectFromVertex: Geo4Family = {
  family: 'select-from-vertex',
  skill: 'All the diagonals are drawn: select the ones that start at a named vertex (for example all three from one vertex of a hexagon).',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = anyPolygon(random, [5, 6, 6], 0.25);
      const all = diagonalsOf(poly);
      return { poly, all, scene: buildScene(poly, { asSides: true, segments: all.map((d) => diagonalSegment(d)) }) };
    }, 120);
    const vertex = pickRandom(random, built.poly.ids);
    const correct = diagonalsFromVertex(built.poly.ids, vertex);
    return {
      ...base(ctx),
      family: 'select-from-vertex',
      promptKey: K('q.selectFrom'),
      promptParams: { v: vertex },
      noteKey: K('note.selectFrom'),
      scene: built.scene,
      response: { type: 'select', target: 'segment' },
      evaluate: selectEvaluator({
        correct,
        sides: sidesOf(built.poly),
        okKey: FB('selFrom.ok'),
        okParams: { v: vertex, count: correct.length },
        sideKey: FB('selFrom.side'),
        otherKey: FB('selFrom.other'),
        missingKey: FB('selFrom.missing'),
        missingParams: { v: vertex },
      }),
      solution: encodeIds(correct),
      answerText: namesOf(correct),
    };
  },
};

const countFromVertex: Geo4Family = {
  family: 'count-from-vertex',
  skill: 'All the diagonals are drawn: count the ones that start at a named vertex.',
  difficulties: ['intermediate'],
  response: 'count',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = anyPolygon(random, [4, 5, 6], 0.25);
      return { poly, scene: buildScene(poly, { segments: diagonalsOf(poly).map((d) => diagonalSegment(d)) }) };
    }, 120);
    const vertex = pickRandom(random, built.poly.ids);
    const from = diagonalsFromVertex(built.poly.ids, vertex);
    const marks = Object.fromEntries(from.map((key) => [key, 'correct' as const]));
    return {
      ...base(ctx),
      family: 'count-from-vertex',
      promptKey: K('q.countFrom'),
      promptParams: { v: vertex },
      scene: built.scene,
      response: { type: 'count', max: 20 },
      evaluate: countEvaluator({
        answer: from.length,
        okKey: FB('countFrom.ok'),
        okParams: { v: vertex, count: from.length, segs: namesOf(from) },
        wrongKey: FB('countFrom.wrong'),
        wrongParams: { v: vertex, count: from.length, segs: namesOf(from) },
        marks,
      }),
      solution: String(from.length),
      answerText: String(from.length),
    };
  },
};

const nonAdjacentVertices: Geo4Family = {
  family: 'nonadjacent-vertices',
  skill: 'Tap all the vertices that are NOT neighbours of a named vertex (the ends of its diagonals).',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = anyPolygon(random, [4, 5, 6, 7], 0.25);
      return { poly: p, scene: buildScene(p) };
    });
    const n = poly.ids.length;
    const vertex = pickRandom(random, poly.ids);
    const at = poly.ids.indexOf(vertex);
    const correct = poly.ids.filter((_, i) => i !== at && !areAdjacent(n, at, i));
    const neighbours = poly.ids.filter((_, i) => i !== at && areAdjacent(n, at, i));
    return {
      ...base(ctx),
      family: 'nonadjacent-vertices',
      promptKey: K('q.nonAdjacent'),
      promptParams: { v: vertex },
      noteKey: K('note.nonAdjacent'),
      scene,
      response: { type: 'select', target: 'point' },
      evaluate: selectEvaluator({
        correct,
        sides: neighbours,
        decoys: [vertex],
        okKey: FB('nonAdj.ok'),
        okParams: { v: vertex },
        sideKey: FB('nonAdj.neighbour'),
        decoyKey: FB('nonAdj.self'),
        otherKey: FB('nonAdj.other'),
        missingKey: FB('nonAdj.missing'),
        missingParams: { v: vertex },
      }),
      solution: encodeIds(correct),
      answerText: correct.join(', '),
    };
  },
};

const concaveDrawFromVertex: Geo4Family = {
  family: 'concave-draw-from-vertex',
  skill: 'Draw ALL the diagonals from a named vertex of a polygon with a dent; one of them may run outside the polygon.',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = concavePolygon(random, [5, 5, 6]);
      return { poly: p, scene: buildScene(p) };
    });
    const withOutside = poly.ids.filter((id) => diagonalsFromVertex(poly.ids, id).some((k) => placementOf(poly, k) !== 'inside'));
    const vertex = pickRandom(random, withOutside.length > 0 ? withOutside : poly.ids);
    const valid = diagonalsFromVertex(poly.ids, vertex);
    return {
      ...base(ctx),
      family: 'concave-draw-from-vertex',
      promptKey: K('q.concaveDrawFrom'),
      promptParams: { v: vertex },
      noteKey: K('note.concaveDrawFrom'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({
        ids: poly.ids,
        mode: 'set',
        valid,
        vertex,
        okKey: FB('concFrom.ok'),
        okParams: { v: vertex, count: valid.length },
        missingKey: FB('concFrom.missing'),
      }),
      solution: encodeIds(valid),
      answerText: namesOf(valid),
    };
  },
};

// ------------------------------------------------------------------ advanced

const compareVertices: Geo4Family = {
  family: 'compare-vertices',
  skill: 'Compare two different vertices of the same polygon: does one of them have more diagonals than the other?',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = anyPolygon(random, [5, 6, 6], 0.4);
      return { poly, scene: buildScene(poly, { segments: diagonalsOf(poly).map((d) => diagonalSegment(d)) }) };
    }, 120);
    const [v, w] = orderedPair(random, built.poly.ids);
    const dv = diagonalsFromVertex(built.poly.ids, v).length;
    const dw = diagonalsFromVertex(built.poly.ids, w).length;
    const answer = dv === dw ? 'same' : dv > dw ? 'first' : 'second';
    const params = { v, w, count: dv };
    const spec = (id: string): ChoiceSpec => ({
      id,
      correct: id === answer,
      messageKey: id === answer ? FB('cmpV.ok') : id === 'same' ? FB('cmpV.notSame') : FB('cmpV.more'),
      messageParams: params,
    });
    const order = shuffle(random, ['first', 'second', 'same']);
    const label = (id: string): ChoiceOption => (id === 'same' ? { id, labelKey: K('opt.same') } : textOption(id, id === 'first' ? v : w));
    return {
      ...base(ctx),
      family: 'compare-vertices',
      promptKey: K('q.compareVertices'),
      promptParams: params,
      noteKey: K('note.compareVertices'),
      scene: built.scene,
      response: { type: 'choice', options: order.map(label), columns: 1 },
      evaluate: choiceEvaluator(order.map(spec)),
      solution: answer,
      answerText: answer === 'same' ? K('opt.same') : answer === 'first' ? v : w,
    };
  },
};

const busiestVertex: Geo4Family = {
  family: 'busiest-vertex',
  skill: 'Some diagonals are drawn: which vertex has the most drawn diagonals starting at it (a different number at different vertices)?',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      for (let i = 0; i < 400; i += 1) {
        const poly = anyPolygon(random, [5, 6, 6], 0.3);
        const all = diagonalsOf(poly);
        const shown = pickN(random, all, randomInt(random, 3, Math.min(5, all.length - 1)));
        const degree = poly.ids.map((id) => shown.filter((k) => k.split('-').includes(id)).length);
        const top = Math.max(...degree);
        if (top < 2 || degree.filter((d) => d === top).length !== 1) continue;
        return { poly, shown, degree, scene: buildScene(poly, { segments: shown.map((d) => diagonalSegment(d)) }) };
      }
      throw new Error('busiest-vertex: no figure');
    }, 60);
    const { poly, degree } = built;
    const top = Math.max(...degree);
    const best = poly.ids[degree.indexOf(top)];
    const others = pickN(random, poly.ids.filter((id) => id !== best), 3);
    const ids = shuffle(random, [best, ...others]);
    const table: ChoiceSpec[] = ids.map((id) => ({
      id,
      correct: id === best,
      messageKey: id === best ? FB('busiest.ok') : FB('busiest.wrong'),
      messageParams: { v: id, count: degree[poly.ids.indexOf(id)], best, top },
    }));
    return {
      ...base(ctx),
      family: 'busiest-vertex',
      promptKey: K('q.busiest'),
      scene: built.scene,
      response: { type: 'choice', options: ids.map((id) => textOption(id, id)), columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: best,
      answerText: best,
    };
  },
};

const drawTwoVertices: Geo4Family = {
  family: 'draw-two-vertices',
  skill: 'Draw all the diagonals from one vertex and from another vertex; a diagonal that joins the two is drawn only once.',
  difficulties: ['advanced'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = anyPolygon(random, [5, 6, 6], 0.25);
      return { poly: p, scene: buildScene(p) };
    });
    const n = poly.ids.length;
    const pairs: [string, string][] = [];
    for (let i = 0; i < n; i += 1) for (let j = i + 2; j < n; j += 1) if (!areAdjacent(n, i, j)) pairs.push([poly.ids[i], poly.ids[j]]);
    const [v, w] = pickRandom(random, pairs);
    const valid = [...new Set([...diagonalsFromVertex(poly.ids, v), ...diagonalsFromVertex(poly.ids, w)])].sort();
    return {
      ...base(ctx),
      family: 'draw-two-vertices',
      promptKey: K('q.drawTwo'),
      promptParams: { v, w },
      noteKey: K('note.drawTwo'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({
        ids: poly.ids,
        mode: 'set',
        valid,
        okKey: FB('two.ok'),
        okParams: { v, w, count: valid.length },
        missingKey: FB('two.missing'),
        missingParams: { v, w },
        offKey: FB('two.off'),
        offParams: { v, w },
      }),
      solution: encodeIds(valid),
      answerText: namesOf(valid),
    };
  },
};

export const VERTEX_FAMILIES: Geo4Family[] = [
  concaveSelectAll,
  selectFromVertex,
  countFromVertex,
  nonAdjacentVertices,
  concaveDrawFromVertex,
  compareVertices,
  busiestVertex,
  drawTwoVertices,
];

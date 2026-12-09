import { pickRandom, randomInt } from '../../../utils/seededRandom';
import { areAdjacent, diagonalCount, diagonalsFromEachVertex, diagonalsFromVertex } from '../../math';
import {
  buildGeo4Session,
  defineGeo4Activity,
  encodeIds,
  type ChoiceOption,
  type FamilyContext,
  type Geo4Difficulty,
  type Geo4Family,
} from '../../question';
import type { GeoScene, SceneSegment } from '../../scene';
import { choiceEvaluator, countEvaluator, drawEvaluator, nameOf, namesOf, selectEvaluator, textOption, type ChoiceSpec } from './grading';
import {
  buildScene,
  concavePolygon,
  diagonalSegment,
  diagonalsOf,
  isHorizontal,
  isVertical,
  makePolygon,
  midSideDecoy,
  placementOf,
  shuffle,
  sidesOf,
  strayDecoy,
  untilLegible,
  type Decoy,
  type Poly,
  type PolyShape,
  type Random,
} from './geometry';
import { TRUE_FALSE_STATEMENTS } from './statements';
import { VERTEX_FAMILIES } from './vertexFamilies';

const K = (s: string) => `geometry4.diagonals.${s}`;
const FB = (s: string) => K(`fb.${s}`);
const pickN = <T>(random: Random, items: readonly T[], k: number): T[] => shuffle(random, items).slice(0, k);

/** Letters in a random order, so "AC" and "CA" both appear for the same segment. */
function pairLabel(random: Random, key: string): string {
  const [a, b] = key.split('-');
  return random() < 0.3 ? `${b}${a}` : `${a}${b}`;
}
const reverseOf = (label: string): string => label.split('').reverse().join('');
const isWrapPair = (poly: Poly, key: string): boolean => {
  const [a, b] = key.split('-').map((id) => poly.ids.indexOf(id));
  return Math.abs(a - b) === poly.ids.length - 1;
};
const IRREGULAR_SHAPES: PolyShape[] = ['irregular', 'irregular', 'regular'];

const base = ({ id, difficulty }: FamilyContext): { id: string; difficulty: Geo4Difficulty } => ({ id, difficulty });

function ordinaryPolygon(random: Random, ns: readonly number[], tiltedChance = 0.35): Poly {
  return makePolygon(random, {
    n: pickRandom(random, ns),
    shape: pickRandom(random, IRREGULAR_SHAPES),
    rotation: random() < tiltedChance ? 'tilted' : 'upright',
  });
}

// ======================================================================= BASIC

const identifyDiagonal: Geo4Family = {
  family: 'identify-diagonal',
  skill: 'Pick, among a few named segments of a polygon, the one that is a diagonal (the others are sides).',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 5, 6]);
      return { poly: p, scene: buildScene(p) };
    });
    const diag = pickRandom(random, diagonalsOf(poly));
    const sides = pickN(random, sidesOf(poly), randomInt(random, 2, 3));
    const keys = shuffle(random, [diag, ...sides]);
    const label = new Map(keys.map((key) => [key, pairLabel(random, key)]));
    const table: ChoiceSpec[] = keys.map((key) => ({
      id: key,
      correct: key === diag,
      messageKey: key === diag ? FB('identify.ok') : FB(isWrapPair(poly, key) ? 'identify.sideWrap' : 'identify.side'),
      messageParams: { pair: label.get(key)! },
    }));
    return {
      ...base(ctx),
      family: 'identify-diagonal',
      promptKey: K('q.identify'),
      scene,
      response: { type: 'choice', options: keys.map((key) => textOption(key, label.get(key)!)), columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: diag,
      answerText: label.get(diag)!,
    };
  },
};

const sideOrDiagonal: Geo4Family = {
  family: 'side-or-diagonal',
  skill: 'Decide whether the segment joining two named vertices is a side or a diagonal (including the first and last vertex).',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 6]);
      return { poly: p, scene: buildScene(p) };
    });
    const isDiagonal = random() < 0.5;
    let key: string;
    if (isDiagonal) key = pickRandom(random, diagonalsOf(poly));
    else {
      const wrap = sidesOf(poly).filter((k) => isWrapPair(poly, k));
      key = random() < 0.4 ? wrap[0] : pickRandom(random, sidesOf(poly));
    }
    const [a, b] = random() < 0.5 ? key.split('-') : key.split('-').reverse();
    const wrap = !isDiagonal && isWrapPair(poly, key);
    const params = { a, b };
    const okKey = isDiagonal ? FB('sd.diagOk') : FB(wrap ? 'sd.sideWrapOk' : 'sd.sideOk');
    const wrongKey = isDiagonal ? FB('sd.diagWrong') : FB(wrap ? 'sd.sideWrapWrong' : 'sd.sideWrong');
    const answer = isDiagonal ? 'diagonal' : 'side';
    const table: ChoiceSpec[] = [
      { id: 'side', correct: !isDiagonal, messageKey: isDiagonal ? wrongKey : okKey, messageParams: params },
      { id: 'diagonal', correct: isDiagonal, messageKey: isDiagonal ? okKey : wrongKey, messageParams: params },
    ];
    return {
      ...base(ctx),
      family: 'side-or-diagonal',
      promptKey: K('q.sideOrDiagonal'),
      promptParams: params,
      scene,
      response: { type: 'choice', options: [{ id: 'side', labelKey: K('opt.side') }, { id: 'diagonal', labelKey: K('opt.diagonal') }], columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: answer,
      answerText: `${a}${b}: ${answer}`,
    };
  },
};

const notADiagonal: Geo4Family = {
  family: 'not-a-diagonal',
  skill: 'Among three numbered segments in a polygon, find the one that is not a diagonal because it ends in the middle of a side.',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      for (let i = 0; i < 100; i += 1) {
        const poly = ordinaryPolygon(random, [4, 5, 5, 6], 0.3);
        const decoy = midSideDecoy(poly, random);
        if (!decoy) continue;
        const diags = pickN(random, diagonalsOf(poly), 2);
        const order = shuffle(random, [...diags, decoy.segment.id]);
        const segments: SceneSegment[] = [...diags.map((k) => diagonalSegment(k)), decoy.segment].map((s) => ({ ...s, label: String(order.indexOf(s.id) + 1) }));
        return { decoy, order, scene: buildScene(poly, { segments, extraPoints: [decoy.point] }) };
      }
      throw new Error('not-a-diagonal: no figure');
    });
    const { decoy, order } = built;
    const numberOf = (segId: string) => String(order.indexOf(segId) + 1);
    const table: ChoiceSpec[] = order.map((segId) => ({
      id: segId,
      correct: segId === decoy.segment.id,
      messageKey: segId === decoy.segment.id ? FB('notDiag.ok') : FB('notDiag.isDiag'),
      messageParams: { n: numberOf(segId) },
      marks: segId === decoy.segment.id ? { [segId]: 'correct' } : { [segId]: 'wrong', [decoy.segment.id]: 'correct' },
    }));
    return {
      ...base(ctx),
      family: 'not-a-diagonal',
      promptKey: K('q.notDiagonal'),
      scene: built.scene,
      response: { type: 'choice', options: order.map((segId) => textOption(segId, numberOf(segId))), columns: 3 },
      evaluate: choiceEvaluator(table),
      solution: decoy.segment.id,
      answerText: numberOf(decoy.segment.id),
    };
  },
};

const diagonalEndpoints: Geo4Family = {
  family: 'diagonal-endpoints',
  skill: 'Read which two vertices a drawn diagonal joins (letter order does not matter: AC = CA).',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, diag, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 6]);
      const d = pickRandom(random, diagonalsOf(p));
      return { poly: p, diag: d, scene: buildScene(p, { segments: [diagonalSegment(d)] }) };
    });
    const [a, b] = diag.split('-');
    const touching = (k: string) => k.split('-').some((e) => e === a || e === b);
    const otherDiagonals = diagonalsOf(poly).filter((k) => k !== diag && touching(k));
    const wrong: string[] = [];
    if (otherDiagonals.length > 0) wrong.push(pickRandom(random, otherDiagonals));
    for (const side of shuffle(random, sidesOf(poly).filter(touching))) if (wrong.length < 3) wrong.push(side);
    const keys = shuffle(random, [diag, ...wrong]);
    const label = new Map(keys.map((key) => [key, pairLabel(random, key)]));
    const isSide = (key: string) => areAdjacent(poly.ids.length, poly.ids.indexOf(key.split('-')[0]), poly.ids.indexOf(key.split('-')[1]));
    const table: ChoiceSpec[] = keys.map((key) => ({
      id: key,
      correct: key === diag,
      messageKey: key === diag ? FB('end.ok') : isSide(key) ? FB('end.side') : FB('end.other'),
      messageParams: key === diag ? { pair: label.get(key)!, rev: reverseOf(label.get(key)!) } : { pair: label.get(key)!, rev: '' },
      marks: key === diag ? undefined : { [diag]: 'correct' },
    }));
    return {
      ...base(ctx),
      family: 'diagonal-endpoints',
      promptKey: K('q.endpoints'),
      scene,
      response: { type: 'choice', options: keys.map((key) => textOption(key, label.get(key)!)), columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: diag,
      answerText: label.get(diag)!,
    };
  },
};

const triangleDiagonals: Geo4Family = {
  family: 'triangle-diagonals',
  skill: 'Decide whether a polygon (often a triangle) has any diagonal at all.',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const n = pickRandom(random, [3, 3, 4, 5]);
    const { poly, scene } = untilLegible(() => {
      const p = makePolygon(random, { n, shape: pickRandom(random, IRREGULAR_SHAPES), rotation: random() < 0.4 ? 'tilted' : 'upright' });
      return { poly: p, scene: buildScene(p) };
    });
    const has = n > 3;
    const params = { pair: has ? pickRandom(random, diagonalsOf(poly)).replace('-', '') : '' };
    const table: ChoiceSpec[] = [
      { id: 'yes', correct: has, messageKey: has ? FB('tri.yesOk') : FB('tri.noWrong'), messageParams: params },
      { id: 'no', correct: !has, messageKey: has ? FB('tri.yesWrong') : FB('tri.noOk'), messageParams: params },
    ];
    return {
      ...base(ctx),
      family: 'triangle-diagonals',
      promptKey: K('q.hasDiagonal'),
      scene,
      response: { type: 'choice', options: [{ id: 'yes', labelKey: K('opt.yes') }, { id: 'no', labelKey: K('opt.no') }], columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: has ? 'yes' : 'no',
      answerText: has ? 'yes' : 'no',
    };
  },
};

// ================================================================ INTERMEDIATE

interface SelectScene {
  poly: Poly;
  scene: GeoScene;
  diags: string[];
  decoy: Decoy | null;
}

/** Sides as selectable segments, some diagonals drawn, and (optionally) a segment that ends mid-side. */
function selectScene(random: Random, ns: readonly number[], tilted: boolean, decoyChance: number): SelectScene {
  return untilLegible(() => {
    const poly = makePolygon(random, {
      n: pickRandom(random, ns),
      shape: pickRandom(random, IRREGULAR_SHAPES),
      rotation: tilted ? 'tilted' : random() < 0.25 ? 'tilted' : 'upright',
    });
    const all = diagonalsOf(poly);
    const k = poly.ids.length === 4 ? 2 : poly.ids.length === 5 ? randomInt(random, 2, 3) : randomInt(random, 3, 4);
    const diags = pickN(random, all, k);
    const decoy = random() < decoyChance ? midSideDecoy(poly, random) : null;
    const segments = [...diags.map((d) => diagonalSegment(d)), ...(decoy ? [decoy.segment] : [])];
    return { poly, diags, decoy, scene: buildScene(poly, { asSides: true, segments, extraPoints: decoy ? [decoy.point] : [] }) };
  });
}

function selectAllFamily(name: 'select-all-diagonals' | 'rotated-diagonals'): Geo4Family {
  const rotated = name === 'rotated-diagonals';
  return {
    family: name,
    skill: rotated
      ? 'Select all diagonals among the segments of a polygon that is turned to a tilted position.'
      : 'Select all diagonals among the segments shown (sides and segments that end in the middle of a side are not diagonals).',
    difficulties: ['intermediate'],
    response: 'select',
    make: (ctx) => {
      const { random } = ctx;
      const { poly, scene, diags, decoy } = selectScene(random, rotated ? [5, 5, 6, 4] : [4, 5, 5, 6], rotated, rotated ? 0.3 : 0.55);
      return {
        ...base(ctx),
        family: name,
        promptKey: K(rotated ? 'q.selectAllRotated' : 'q.selectAll'),
        noteKey: K('note.selectAll'),
        scene,
        response: { type: 'select', target: 'segment' },
        evaluate: selectEvaluator({
          correct: diags,
          sides: sidesOf(poly),
          decoys: decoy ? [decoy.segment.id] : [],
          okKey: FB(rotated ? 'rot.ok' : 'selAll.ok'),
          sideKey: FB('selAll.side'),
          decoyKey: FB('selAll.decoy'),
          missingKey: FB('selAll.missing'),
        }),
        solution: encodeIds(diags),
        answerText: namesOf(diags),
      };
    },
  };
}

const drawOneDiagonal: Geo4Family = {
  family: 'draw-one-diagonal',
  skill: 'Draw exactly one diagonal of a polygon by tapping two vertices (adjacent vertices are allowed and explained).',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 6], 0.4);
      return { poly: p, scene: buildScene(p) };
    });
    const valid = diagonalsOf(poly);
    return {
      ...base(ctx),
      family: 'draw-one-diagonal',
      promptKey: K('q.drawOne'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, mode: 'one', valid, okKey: FB('drawOne.ok') }),
      solution: valid[0],
      answerText: namesOf([valid[0]]),
    };
  },
};

const drawFromVertexOne: Geo4Family = {
  family: 'draw-from-vertex',
  skill: 'Draw one diagonal that starts at a specified vertex.',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 6], 0.4);
      return { poly: p, scene: buildScene(p) };
    });
    const vertex = pickRandom(random, poly.ids);
    const valid = diagonalsFromVertex(poly.ids, vertex);
    return {
      ...base(ctx),
      family: 'draw-from-vertex',
      promptKey: K('q.drawOneFrom'),
      promptParams: { v: vertex },
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, mode: 'one', valid, vertex, okKey: FB('fromOne.ok'), okParams: { v: vertex } }),
      solution: valid[0],
      answerText: namesOf([valid[0]]),
    };
  },
};

const drawAllFromVertex: Geo4Family = {
  family: 'draw-all-from-vertex',
  skill: 'Draw ALL the diagonals that start at a specified vertex (complete-set validation).',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = ordinaryPolygon(random, [4, 5, 5, 6], 0.4);
      return { poly: p, scene: buildScene(p) };
    });
    const vertex = pickRandom(random, poly.ids);
    const valid = diagonalsFromVertex(poly.ids, vertex);
    return {
      ...base(ctx),
      family: 'draw-all-from-vertex',
      promptKey: K('q.drawAllFrom'),
      promptParams: { v: vertex },
      noteKey: K('note.drawAll'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({
        ids: poly.ids,
        mode: 'set',
        valid,
        vertex,
        okKey: FB('fromAll.ok'),
        okParams: { v: vertex, count: valid.length },
        missingKey: FB('fromAll.missing'),
      }),
      solution: encodeIds(valid),
      answerText: namesOf(valid),
    };
  },
};

interface PartialScene {
  poly: Poly;
  scene: GeoScene;
  shown: string[];
  missing: string[];
}

/** A polygon with all diagonals drawn except some of them. */
function partialScene(random: Random, ns: readonly number[], missingCount: (n: number) => number, shape?: PolyShape): PartialScene {
  return untilLegible(() => {
    const poly = makePolygon(random, { n: pickRandom(random, ns), shape: shape ?? pickRandom(random, IRREGULAR_SHAPES), rotation: random() < 0.4 ? 'tilted' : 'upright' });
    const all = diagonalsOf(poly);
    const missing = pickN(random, all, missingCount(poly.ids.length));
    const shown = all.filter((k) => !missing.includes(k));
    return { poly, shown, missing, scene: buildScene(poly, { segments: shown.map((k) => diagonalSegment(k)) }) };
  });
}

const drawMissing: Geo4Family = {
  family: 'draw-missing-diagonal',
  skill: 'Complete a partly drawn figure: all diagonals but one are drawn; draw the missing one.',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene, shown, missing } = partialScene(random, [4, 4, 5], () => 1);
    return {
      ...base(ctx),
      family: 'draw-missing-diagonal',
      promptKey: K('q.drawMissing'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, existing: shown, mode: 'set', valid: missing, okKey: FB('missing.ok'), okParams: { segs: namesOf(missing) }, missingKey: FB('missing.none') }),
      solution: encodeIds(missing),
      answerText: namesOf(missing),
    };
  },
};

const whichMissing: Geo4Family = {
  family: 'which-diagonal-missing',
  skill: 'Name the one diagonal that is still missing from a partly drawn polygon.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene, shown, missing } = partialScene(random, [4, 5, 5], () => 1);
    const answer = missing[0];
    const wrongShown = pickN(random, shown, Math.min(2, shown.length));
    const wrongSides = pickN(random, sidesOf(poly), 3 - wrongShown.length);
    const keys = shuffle(random, [answer, ...wrongShown, ...wrongSides]);
    const label = new Map(keys.map((key) => [key, pairLabel(random, key)]));
    const table: ChoiceSpec[] = keys.map((key) => ({
      id: key,
      correct: key === answer,
      messageKey: key === answer ? FB('which.ok') : shown.includes(key) ? FB('which.drawn') : FB('which.side'),
      messageParams: { pair: label.get(key)! },
      marks: key === answer ? undefined : Object.fromEntries(answer.split('-').map((e) => [e, 'missing' as const])),
    }));
    return {
      ...base(ctx),
      family: 'which-diagonal-missing',
      promptKey: K('q.whichMissing'),
      scene,
      response: { type: 'choice', options: keys.map((key) => textOption(key, label.get(key)!)), columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: answer,
      answerText: label.get(answer)!,
    };
  },
};

const countDisplayed: Geo4Family = {
  family: 'count-displayed-diagonals',
  skill: 'Count the diagonals that are drawn (ignoring the sides and a segment that ends in the middle of a side).',
  difficulties: ['intermediate'],
  response: 'count',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = ordinaryPolygon(random, [4, 5, 5, 6], 0.4);
      const all = diagonalsOf(poly);
      const k = poly.ids.length === 4 ? randomInt(random, 1, 2) : randomInt(random, 2, 4);
      const diags = pickN(random, all, k);
      const decoy = random() < 0.45 ? midSideDecoy(poly, random) : null;
      const segments = [...diags.map((d) => diagonalSegment(d)), ...(decoy ? [decoy.segment] : [])];
      return { diags, decoy, scene: buildScene(poly, { segments, extraPoints: decoy ? [decoy.point] : [] }) };
    });
    const marks = Object.fromEntries([...built.diags.map((d) => [d, 'correct' as const]), ...(built.decoy ? [[built.decoy.segment.id, 'wrong' as const]] : [])]);
    const count = built.diags.length;
    return {
      ...base(ctx),
      family: 'count-displayed-diagonals',
      promptKey: K('q.countShown'),
      scene: built.scene,
      response: { type: 'count', max: 20 },
      evaluate: countEvaluator({ answer: count, okKey: FB('countShown.ok'), okParams: { count }, wrongKey: FB('countShown.wrong'), wrongParams: { count }, marks }),
      solution: String(count),
      answerText: String(count),
    };
  },
};

const horizontalVertical: Geo4Family = {
  family: 'horizontal-vertical-diagonal',
  skill: 'Draw a horizontal or a vertical diagonal (a diagonal does not have to be slanted; a horizontal side is still not a diagonal).',
  difficulties: ['intermediate'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const orientation = random() < 0.5 ? 'horizontal' : 'vertical';
    const rotation = orientation === 'horizontal' ? pickRandom(random, [0, 180]) : pickRandom(random, [90, 270]);
    const { poly, scene } = untilLegible(() => {
      const p = makePolygon(random, { n: pickRandom(random, [4, 5, 5, 6]), shape: 'symmetric', rotation });
      return { poly: p, scene: buildScene(p) };
    });
    const test = orientation === 'horizontal' ? isHorizontal : isVertical;
    const valid = diagonalsOf(poly).filter((key) => test(poly, key));
    if (valid.length === 0) throw new Error('horizontal-vertical-diagonal: no qualifying diagonal');
    return {
      ...base(ctx),
      family: 'horizontal-vertical-diagonal',
      promptKey: K(orientation === 'horizontal' ? 'q.drawHorizontal' : 'q.drawVertical'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, mode: 'one', valid, orientation, okKey: FB(orientation === 'horizontal' ? 'hv.okH' : 'hv.okV') }),
      solution: valid[0],
      answerText: namesOf([valid[0]]),
    };
  },
};

// ================================================================== ADVANCED

const drawAllDiagonals: Geo4Family = {
  family: 'draw-all-diagonals',
  skill: 'Draw ALL the diagonals of a polygon (complete-set validation; no duplicates, no sides).',
  difficulties: ['advanced'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = makePolygon(random, {
        n: pickRandom(random, [4, 5, 5, 6]),
        shape: pickRandom<PolyShape>(random, ['irregular', 'irregular', 'regular', 'symmetric']),
        rotation: random() < 0.5 ? 'tilted' : 'upright',
      });
      return { poly: p, scene: buildScene(p) };
    });
    const valid = diagonalsOf(poly);
    return {
      ...base(ctx),
      family: 'draw-all-diagonals',
      promptKey: K('q.drawAll'),
      noteKey: K('note.drawAll'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, mode: 'set', valid, okKey: FB('drawAll.ok'), okParams: { count: valid.length }, missingKey: FB('drawAll.missing') }),
      solution: encodeIds(valid),
      answerText: namesOf(valid),
    };
  },
};

const countAll: Geo4Family = {
  family: 'count-all-diagonals',
  skill: 'Work out how many different diagonals a polygon has (each counted once; AC = CA).',
  difficulties: ['advanced'],
  response: 'count',
  make: (ctx) => {
    const { random } = ctx;
    const n = pickRandom(random, [4, 5, 5, 6]);
    const { poly, scene } = untilLegible(() => {
      const p = random() < 0.3 ? makePolygon(random, { n, shape: 'concave', rotation: 'tilted' }) : ordinaryPolygon(random, [n], 0.4);
      return { poly: p, scene: buildScene(p) };
    });
    const total = diagonalCount(n);
    const per = diagonalsFromEachVertex(n);
    const plain = countEvaluator({ answer: total, okKey: FB('countAll.ok'), okParams: { total }, wrongKey: FB('countAll.wrong'), wrongParams: { n, per, total } });
    void poly;
    return {
      ...base(ctx),
      family: 'count-all-diagonals',
      promptKey: K('q.countAll'),
      noteKey: K('note.countAll'),
      scene,
      response: { type: 'count', max: 30 },
      evaluate: (value) => {
        if (value === String(n * per) && n * per !== total) return { correct: false, messageKey: FB('countAll.double'), messageParams: { total } };
        if (value === String(per) && per !== total) return { correct: false, messageKey: FB('countAll.oneVertex'), messageParams: { per, n } };
        return plain(value);
      },
      solution: String(total),
      answerText: String(total),
    };
  },
};

const concaveOutsideSelect: Geo4Family = {
  family: 'concave-outside-select',
  skill: 'In a concave polygon with all its diagonals drawn, select the diagonals that go outside the polygon (they are still diagonals).',
  difficulties: ['advanced'],
  response: 'select',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      const poly = concavePolygon(random, [4, 5, 5]);
      const all = diagonalsOf(poly);
      return { poly, all, scene: buildScene(poly, { segments: all.map((k) => diagonalSegment(k)) }) };
    });
    const outside = built.all.filter((k) => placementOf(built.poly, k) !== 'inside');
    return {
      ...base(ctx),
      family: 'concave-outside-select',
      promptKey: K('q.outsideSelect'),
      noteKey: K('note.outsideSelect'),
      scene: built.scene,
      response: { type: 'select', target: 'segment' },
      evaluate: selectEvaluator({ correct: outside, okKey: FB('outSel.ok'), otherKey: FB('outSel.inside'), missingKey: FB('outSel.missing') }),
      solution: encodeIds(outside),
      answerText: namesOf(outside),
    };
  },
};

const concaveDrawAll: Geo4Family = {
  family: 'concave-draw-all',
  skill: 'Draw all the diagonals of a concave polygon; diagonals that run outside the polygon are accepted and explained.',
  difficulties: ['advanced'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene } = untilLegible(() => {
      const p = concavePolygon(random, [4, 5, 5]);
      return { poly: p, scene: buildScene(p) };
    });
    const valid = diagonalsOf(poly);
    const outside = valid.filter((k) => placementOf(poly, k) !== 'inside');
    return {
      ...base(ctx),
      family: 'concave-draw-all',
      promptKey: K('q.drawAll'),
      noteKey: K('note.drawAll'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, mode: 'set', valid, okKey: FB('concDraw.ok'), okParams: { outside: namesOf(outside) }, missingKey: FB('concDraw.missing') }),
      solution: encodeIds(valid),
      answerText: namesOf(valid),
    };
  },
};

const externalVsInvalid: Geo4Family = {
  family: 'external-vs-invalid',
  skill: 'Tell an external diagonal of a concave polygon from segments that are not diagonals (ending mid-side, or at a point that is not a vertex).',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      for (let i = 0; i < 200; i += 1) {
        const poly = makePolygon(random, { n: pickRandom(random, [4, 5, 5]), shape: 'concave', rotation: random() < 0.5 ? 'tilted' : 'upright' });
        const outside = diagonalsOf(poly).filter((k) => placementOf(poly, k) === 'outside');
        if (outside.length === 0) continue;
        const mid = midSideDecoy(poly, random, 'x');
        if (!mid) continue;
        const stray = strayDecoy(poly, random, randomInt(random, 0, poly.ids.length - 1), 'y');
        if (!stray || stray.from === mid.from) continue;
        const external = pickRandom(random, outside);
        const order = shuffle(random, [external, mid.segment.id, stray.segment.id]);
        const segments: SceneSegment[] = [diagonalSegment(external), mid.segment, stray.segment].map((s) => ({ ...s, label: String(order.indexOf(s.id) + 1) }));
        return { external, mid, order, scene: buildScene(poly, { segments, extraPoints: [mid.point, stray.point] }) };
      }
      throw new Error('external-vs-invalid: no figure');
    });
    const numberOf = (segId: string) => String(built.order.indexOf(segId) + 1);
    const table: ChoiceSpec[] = built.order.map((segId) => ({
      id: segId,
      correct: segId === built.external,
      messageKey: segId === built.external ? FB('ext.ok') : segId === built.mid.segment.id ? FB('ext.mid') : FB('ext.stray'),
      messageParams: { n: numberOf(segId) },
      marks: segId === built.external ? { [segId]: 'correct' } : { [segId]: 'wrong', [built.external]: 'correct' },
    }));
    return {
      ...base(ctx),
      family: 'external-vs-invalid',
      promptKey: K('q.external'),
      scene: built.scene,
      response: { type: 'choice', options: built.order.map((segId) => textOption(segId, numberOf(segId))), columns: 3 },
      evaluate: choiceEvaluator(table),
      solution: built.external,
      answerText: numberOf(built.external),
    };
  },
};

const growthSequence: Geo4Family = {
  family: 'growth-sequence',
  skill: 'Investigate how the number of diagonals grows as vertices are added: continue the table 0, 2, 5, ... (the formula is never required).',
  difficulties: ['advanced'],
  response: 'count',
  make: (ctx) => {
    const { random } = ctx;
    const n = pickRandom(random, [6, 7]);
    const { scene } = untilLegible(() => {
      const p = makePolygon(random, { n, shape: pickRandom(random, IRREGULAR_SHAPES), rotation: random() < 0.4 ? 'tilted' : 'upright' });
      return { scene: buildScene(p) };
    });
    const total = diagonalCount(n);
    return {
      ...base(ctx),
      family: 'growth-sequence',
      promptKey: K(n === 6 ? 'q.growth6' : 'q.growth7'),
      noteKey: K('note.growth'),
      scene,
      response: { type: 'count', max: 30 },
      evaluate: countEvaluator({ answer: total, okKey: FB('growth.ok'), okParams: { n, total }, wrongKey: FB('growth.wrong'), wrongParams: { n, total, jump: n - 2 } }),
      solution: String(total),
      answerText: String(total),
    };
  },
};

const growthPattern: Geo4Family = {
  family: 'growth-pattern',
  skill: 'Describe the pattern when vertices are added: the number of diagonals goes 0, 2, 5, 9 (the jumps grow).',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const ids = shuffle(random, ['grows', 'plusOne', 'doubles', 'same']);
    const table: ChoiceSpec[] = ids.map((id) => ({ id, correct: id === 'grows', messageKey: FB(`pattern.${id}`) }));
    return {
      ...base(ctx),
      family: 'growth-pattern',
      promptKey: K('q.pattern'),
      response: { type: 'choice', options: ids.map((id): ChoiceOption => ({ id, labelKey: K(`opt.pattern.${id}`) })), columns: 1 },
      evaluate: choiceEvaluator(table),
      solution: 'grows',
      answerText: K('opt.pattern.grows'),
    };
  },
};

const compareCounts: Geo4Family = {
  family: 'compare-counts',
  skill: 'Compare the number of diagonals of two polygons (more vertices means more; equal vertices means equal, whatever the shape).',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const equal = random() < 0.4;
    const n1 = pickRandom(random, [4, 5, 6]);
    const n2 = equal ? n1 : pickRandom(random, [4, 5, 6].filter((n) => n !== n1));
    const { scene } = untilLegible(() => {
      const first = makePolygon(random, { n: n1, shape: equal && random() < 0.5 ? 'concave' : pickRandom(random, IRREGULAR_SHAPES), rotation: 'tilted' });
      const second = makePolygon(random, {
        n: n2,
        shape: equal && first.convex ? 'concave' : pickRandom(random, IRREGULAR_SHAPES),
        rotation: random() < 0.5 ? 'tilted' : 'upright',
      });
      const place = (poly: Poly, tag: string, cx: number) => poly.pts.map((p, i) => ({ id: `${tag}${i}`, x: cx + (p.x - 160) * 0.5, y: 150 + (p.y - 160) * 0.5 }));
      const a = place(first, 'a', 82);
      const b = place(second, 'b', 238);
      const sc: GeoScene = {
        points: [...a, ...b, { id: 'tag1', x: 82, y: 262, dot: false, label: '1', labelAngle: 0 }, { id: 'tag2', x: 238, y: 262, dot: false, label: '2', labelAngle: 0 }],
        polygons: [
          { id: 'p1', vertices: a.map((p) => p.id) },
          { id: 'p2', vertices: b.map((p) => p.id) },
        ],
      };
      return { scene: sc };
    });
    const d1 = diagonalCount(n1);
    const d2 = diagonalCount(n2);
    const answer = d1 === d2 ? 'same' : d1 > d2 ? 'first' : 'second';
    const spec = (id: string): ChoiceSpec => {
      const correct = id === answer;
      if (equal) return { id, correct, messageKey: correct ? FB('cmp.sameOk') : FB('cmp.sameWrong'), messageParams: { n: n1, d: d1 } };
      return { id, correct, messageKey: correct ? FB('cmp.moreOk') : id === 'same' ? FB('cmp.notSame') : FB('cmp.moreWrong'), messageParams: { a: n1, b: n2 } };
    };
    const order = shuffle(random, ['first', 'second', 'same']);
    return {
      ...base(ctx),
      family: 'compare-counts',
      promptKey: K('q.compare'),
      scene,
      response: { type: 'choice', options: order.map((id): ChoiceOption => ({ id, labelKey: K(`opt.cmp.${id}`) })), columns: 1 },
      evaluate: choiceEvaluator(order.map(spec)),
      solution: answer,
      answerText: K(`opt.cmp.${answer}`),
    };
  },
};

const trueFalse: Geo4Family = {
  family: 'true-false',
  skill: 'Decide whether a statement about diagonals is true or false (diagonals inside/outside, adjacent vertices, triangles, AC = CA, counts).',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const statement = pickRandom(random, TRUE_FALSE_STATEMENTS);
    const scene = statement.scene?.(random);
    const table: ChoiceSpec[] = [
      { id: 'true', correct: statement.truth, messageKey: K(`tf.${statement.id}.why`) },
      { id: 'false', correct: !statement.truth, messageKey: K(`tf.${statement.id}.why`) },
    ];
    return {
      ...base(ctx),
      family: 'true-false',
      promptKey: K(`tf.${statement.id}.text`),
      promptParams: statement.params,
      noteKey: K('note.trueFalse'),
      scene,
      response: { type: 'choice', options: [{ id: 'true', labelKey: K('opt.true') }, { id: 'false', labelKey: K('opt.false') }], columns: 2 },
      evaluate: choiceEvaluator(table),
      solution: statement.truth ? 'true' : 'false',
      answerText: statement.truth ? 'true' : 'false',
    };
  },
};

const whyTriangle: Geo4Family = {
  family: 'why-triangle-none',
  skill: 'Explain why a triangle has no diagonals (every pair of vertices is already a side), rejecting size/equal-sides/right-angle misconceptions.',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const { scene } = untilLegible(() => {
      const p = makePolygon(random, { n: 3, shape: 'irregular', rotation: random() < 0.5 ? 'tilted' : 'upright' });
      return { scene: buildScene(p) };
    });
    const wrong = pickN(random, ['small', 'equal', 'right', 'inside'], 3);
    const ids = shuffle(random, ['neighbours', ...wrong]);
    const table: ChoiceSpec[] = ids.map((id) => ({ id, correct: id === 'neighbours', messageKey: FB(`why.${id}`) }));
    return {
      ...base(ctx),
      family: 'why-triangle-none',
      promptKey: K('q.whyTriangle'),
      scene,
      response: { type: 'choice', options: ids.map((id): ChoiceOption => ({ id, labelKey: K(`opt.why.${id}`) })), columns: 1 },
      evaluate: choiceEvaluator(table),
      solution: 'neighbours',
      answerText: K('opt.why.neighbours'),
    };
  },
};

const findWrongSegment: Geo4Family = {
  family: 'find-wrong-segment',
  skill: 'Spot the incorrect construction: among segments someone drew as diagonals, tap the one that is not a diagonal.',
  difficulties: ['advanced'],
  response: 'select',
  make: (ctx) => {
    const { random } = ctx;
    const built = untilLegible(() => {
      for (let i = 0; i < 200; i += 1) {
        const poly = makePolygon(random, { n: pickRandom(random, [5, 5, 6]), shape: pickRandom(random, IRREGULAR_SHAPES), rotation: random() < 0.4 ? 'tilted' : 'upright' });
        const stray = random() < 0.4;
        const decoy = stray ? strayDecoy(poly, random, randomInt(random, 0, poly.ids.length - 1)) : midSideDecoy(poly, random);
        if (!decoy) continue;
        const diags = pickN(random, diagonalsOf(poly), 2);
        const segments = [...diags.map((d) => diagonalSegment(d)), decoy.segment];
        return { decoy, stray, scene: buildScene(poly, { segments, extraPoints: [decoy.point] }) };
      }
      throw new Error('find-wrong-segment: no figure');
    });
    return {
      ...base(ctx),
      family: 'find-wrong-segment',
      promptKey: K('q.findWrong'),
      scene: built.scene,
      response: { type: 'select', target: 'segment', max: 1 },
      evaluate: selectEvaluator({
        correct: [built.decoy.segment.id],
        okKey: FB(built.stray ? 'wrong.okStray' : 'wrong.okMid'),
        otherKey: FB('wrong.isDiag'),
        missingKey: FB('wrong.none'),
      }),
      solution: built.decoy.segment.id,
      answerText: nameOf(built.decoy.segment.id),
    };
  },
};

const completeDrawing: Geo4Family = {
  family: 'complete-the-drawing',
  skill: 'Complete a partly drawn pentagon: draw every diagonal that is still missing (complete-set validation of the remaining ones).',
  difficulties: ['advanced'],
  response: 'draw',
  make: (ctx) => {
    const { random } = ctx;
    const { poly, scene, shown, missing } = partialScene(random, [5], () => randomInt(random, 2, 3), random() < 0.3 ? 'concave' : undefined);
    return {
      ...base(ctx),
      family: 'complete-the-drawing',
      promptKey: K('q.complete'),
      noteKey: K('note.drawAll'),
      scene,
      response: { type: 'draw' },
      evaluate: drawEvaluator({ ids: poly.ids, existing: shown, mode: 'set', valid: missing, okKey: FB('complete.ok'), missingKey: FB('complete.missing') }),
      solution: encodeIds(missing),
      answerText: namesOf(missing),
    };
  },
};

type ClaimKind = 'double' | 'side' | 'triangle';

const correctTheClaim: Geo4Family = {
  family: 'correct-the-claim',
  skill: 'Find and correct a wrong claim about diagonals (a side called a diagonal, AC and CA counted twice, a triangle with a diagonal).',
  difficulties: ['advanced'],
  response: 'choice',
  make: (ctx) => {
    const { random } = ctx;
    const kind: ClaimKind = pickRandom<ClaimKind>(random, ['double', 'side', 'triangle']);
    const n = kind === 'double' ? 4 : kind === 'triangle' ? 3 : pickRandom(random, [4, 5, 6]);
    const { poly, scene } = untilLegible(() => {
      const p = makePolygon(random, { n, shape: pickRandom(random, IRREGULAR_SHAPES), rotation: random() < 0.4 ? 'tilted' : 'upright' });
      return { poly: p, scene: buildScene(p) };
    });
    let params: Record<string, string> = {};
    if (kind === 'double') {
      const [d1, d2] = diagonalsOf(poly);
      const [a, b] = d1.split('-');
      const [c, d] = d2.split('-');
      params = { ab: `${a}${b}`, ba: `${b}${a}`, cd: `${c}${d}`, dc: `${d}${c}` };
    } else if (kind === 'side') {
      const [a, b] = pickRandom(random, sidesOf(poly)).split('-');
      params = { ab: `${a}${b}` };
    }
    const ids = shuffle(random, ['good', 'w1', 'w2']);
    const table: ChoiceSpec[] = ids.map((id) => ({ id, correct: id === 'good', messageKey: K(`claim.${kind}.fb.${id}`), messageParams: params }));
    return {
      ...base(ctx),
      family: 'correct-the-claim',
      promptKey: K(`claim.${kind}.prompt`),
      promptParams: params,
      scene,
      response: { type: 'choice', options: ids.map((id): ChoiceOption => ({ id, labelKey: K(`claim.${kind}.opt.${id}`), label: undefined })), columns: 1 },
      evaluate: choiceEvaluator(table),
      solution: 'good',
      answerText: K(`claim.${kind}.opt.good`),
    };
  },
};

// =================================================================== EXPORT

export const FAMILIES: Geo4Family[] = [
  identifyDiagonal,
  sideOrDiagonal,
  notADiagonal,
  diagonalEndpoints,
  triangleDiagonals,
  selectAllFamily('select-all-diagonals'),
  selectAllFamily('rotated-diagonals'),
  drawOneDiagonal,
  drawFromVertexOne,
  drawAllFromVertex,
  drawMissing,
  whichMissing,
  countDisplayed,
  horizontalVertical,
  drawAllDiagonals,
  countAll,
  concaveOutsideSelect,
  concaveDrawAll,
  externalVsInvalid,
  growthSequence,
  growthPattern,
  compareCounts,
  trueFalse,
  whyTriangle,
  findWrongSegment,
  completeDrawing,
  correctTheClaim,
  ...VERTEX_FAMILIES,
];

export const geo4DiagonalsActivity = defineGeo4Activity({ id: 'geo4Diagonals', i18nPrefix: 'geometry4.diagonals', rulesVersion: 2, families: FAMILIES });

export function generateDiagonalsQuestions({ difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number }) {
  return buildGeo4Session(FAMILIES, { difficulty, count, seed });
}

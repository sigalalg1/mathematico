import type { Geo4Family } from '../../question';
import type { GeoScene } from '../../scene';
import { OVERLAP_GROUPS, type ConceptId } from './concepts';
import {
  between,
  chance,
  distToBoundary,
  intIn,
  letters,
  midPointOf,
  otherLetters,
  pick,
  placeLabels,
  polygonSegments,
  randomPolygon,
  retry,
  shuffle,
  sideId,
  type Rand,
} from './helpers';
import { K, choiceQuestion, matchQuestion, selectQuestion, withLetters, type MatchPair } from './makers';
import { angleFig, figureScene, lineFig, makeFigure, pointFig, rayFig, segmentFig, twoLinesFig } from './scenes';
import { anglePolygon, angleId, diagonalFig, fenceFig, polygonWithAngles, shadedFig } from './shapes';

// ---------------------------------------------------------------- thumbnails

/** A small picture that illustrates one concept. Randomised position, size and rotation. */
export function conceptScene(r: Rand, c: ConceptId): GeoScene {
  switch (c) {
    case 'point':
      return pointFig(r);
    case 'segment':
      return segmentFig(r);
    case 'ray':
      return rayFig(r);
    case 'line':
      return lineFig(r);
    case 'angle':
      return angleFig(r, chance(r) ? between(r, 35, 66) : between(r, 118, 148));
    case 'rightAngle':
      return angleFig(r, 90, { marker: 'right' });
    case 'acuteAngle':
      return angleFig(r, between(r, 30, 68));
    case 'obtuseAngle':
      return angleFig(r, between(r, 116, 150));
    case 'polygon':
      return figureScene(makeFigure(r, chance(r, 0.7) ? 'convex' : 'concave', { margin: 46 }));
    case 'diagonal':
      return diagonalFig(r);
    case 'parallel':
      return twoLinesFig(r, 'parallel').scene;
    case 'perpendicular':
      return twoLinesFig(r, 'perpendicular', { marker: true }).scene;
    case 'intersecting':
      return twoLinesFig(r, 'intersecting').scene;
    case 'perimeter':
      return fenceFig(r);
    case 'area':
      return shadedFig(r);
    default:
      throw new Error(`no picture for ${c}`);
  }
}

const nameKey = (c: string): string => `${K}.concept.${c}.name`;
const defKey = (c: string): string => `${K}.concept.${c}.def`;
const explainKey = (c: string): string => `${K}.fb.def.${c}`;

/** `count` concepts from `pool`, never two from the same overlap group. */
export function pickConcepts(r: Rand, pool: readonly ConceptId[], count: number): ConceptId[] {
  const chosen: ConceptId[] = [];
  const used = new Set<number>();
  for (const c of shuffle(r, pool)) {
    const g = OVERLAP_GROUPS.findIndex((group) => group.includes(c));
    if (g >= 0 && used.has(g)) continue;
    if (g >= 0) used.add(g);
    chosen.push(c);
    if (chosen.length === count) break;
  }
  if (chosen.length < count) throw new Error('not enough distinct concepts');
  return chosen;
}

// ------------------------------------------------------------------- matching

const DEF_POOLS = {
  basic: ['point', 'line', 'segment', 'ray'] as ConceptId[],
  intermediate: ['vertex', 'side', 'angle', 'polygon', 'parallel', 'perpendicular', 'diagonal'] as ConceptId[],
  advanced: ['point', 'line', 'segment', 'ray', 'vertex', 'side', 'angle', 'rightAngle', 'acuteAngle', 'obtuseAngle', 'parallel', 'perpendicular', 'intersecting', 'polygon', 'diagonal', 'perimeter', 'area'] as ConceptId[],
};

const matchDefinition: Geo4Family = {
  family: 'matchDefinition',
  skill: 'Match each concept name to its definition',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'match',
  make: (ctx) => {
    const count = ctx.difficulty === 'advanced' ? 4 : 3;
    const concepts = pickConcepts(ctx.random, DEF_POOLS[ctx.difficulty], count);
    const pairs: MatchPair[] = concepts.map((c) => ({ id: c, left: { labelKey: nameKey(c) }, right: { labelKey: defKey(c) }, explain: explainKey(c) }));
    return matchQuestion(ctx, { family: 'matchDefinition', promptKey: `${K}.ask.matchDefinition`, noteKey: `${K}.note.match`, pairs });
  },
};

const ILLUSTRATION_POOLS = {
  intermediate: ['point', 'segment', 'ray', 'line', 'angle', 'polygon', 'parallel', 'perpendicular', 'intersecting'] as ConceptId[],
  advanced: ['segment', 'ray', 'line', 'rightAngle', 'acuteAngle', 'obtuseAngle', 'polygon', 'diagonal', 'parallel', 'perpendicular', 'intersecting', 'perimeter', 'area'] as ConceptId[],
};

const matchIllustration: Geo4Family = {
  family: 'matchIllustration',
  skill: 'Match each concept name to its drawing',
  difficulties: ['intermediate', 'advanced'],
  response: 'match',
  make: (ctx) => {
    const pool = ctx.difficulty === 'advanced' ? ILLUSTRATION_POOLS.advanced : ILLUSTRATION_POOLS.intermediate;
    const concepts = pickConcepts(ctx.random, pool, ctx.difficulty === 'advanced' ? 4 : 3);
    const pairs: MatchPair[] = concepts.map((c) => ({ id: c, left: { labelKey: nameKey(c) }, right: { scene: conceptScene(ctx.random, c) }, explain: explainKey(c) }));
    return matchQuestion(ctx, { family: 'matchIllustration', promptKey: `${K}.ask.matchIllustration`, noteKey: `${K}.note.match`, pairs });
  },
};

// ------------------------------------------------------------ identify objects

const LINEAR = ['point', 'segment', 'ray', 'line'] as const;
type Linear = (typeof LINEAR)[number];

function linearOptions(r: Rand) {
  return withLetters(shuffle(r, [...LINEAR]).map((c) => ({ id: c, scene: conceptScene(r, c) })));
}

const identifyObject: Geo4Family = {
  family: 'identifyObject',
  skill: 'Identify a point, a segment, a ray or a line in a drawing',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const target = pick(ctx.random, LINEAR) as Linear;
    return choiceQuestion(ctx, {
      family: 'identifyObject',
      promptKey: `${K}.ask.identify.${target}`,
      options: linearOptions(ctx.random),
      correct: target,
      columns: 2,
      why: (chosen) => `${K}.fb.shown.${chosen}`,
      ok: explainKey(target),
    });
  },
};

const identifyByDescription: Geo4Family = {
  family: 'identifyByDescription',
  skill: 'Choose the drawing that fits a description (endpoints, direction)',
  difficulties: ['intermediate'],
  response: 'choice',
  make: (ctx) => {
    const target = pick(ctx.random, LINEAR) as Linear;
    return choiceQuestion(ctx, {
      family: 'identifyByDescription',
      promptKey: `${K}.ask.describe.${target}`,
      options: linearOptions(ctx.random),
      correct: target,
      columns: 2,
      why: (chosen) => `${K}.fb.shown.${chosen}`,
      ok: explainKey(target),
    });
  },
};

// ------------------------------------------------------- vertices and sides

/** A convex polygon with letters, plus a point on a side and a point inside (neither is a vertex). */
function polygonWithDecoys(r: Rand, n: number, decoys: { onSide: number; inside: number }) {
  return retry(60, () => {
    const pts = randomPolygon(r, n, 'convex', { margin: 60, minSide: 78 });
    const names = letters(r, n);
    const base = polygonSegments(pts, names);
    const extras = otherLetters(r, names, decoys.onSide + decoys.inside);
    const onSide: string[] = [];
    const inside: string[] = [];
    const sidesUsed = shuffle(r, pts.map((_, i) => i)).slice(0, decoys.onSide);
    sidesUsed.forEach((i, k) => {
      const m = midPointOf(pts[i], pts[(i + 1) % n], between(r, 0.4, 0.6));
      base.points.push({ id: extras[k], ...m, label: extras[k] });
      onSide.push(extras[k]);
    });
    for (let k = 0; k < decoys.inside; k += 1) {
      const id = extras[decoys.onSide + k];
      const cx = pts.reduce((s, p) => s + p.x, 0) / n;
      const cy = pts.reduce((s, p) => s + p.y, 0) / n;
      const spot = { x: cx + between(r, -10, 10), y: cy + between(r, -10, 10) };
      if (distToBoundary(spot, pts) < 30) return null;
      base.points.push({ id, ...spot, label: id });
      inside.push(id);
    }
    return { scene: placeLabels(base), names, pts, onSide, inside };
  }, 'polygon with extra points');
}

const SHAPE_NAME = ['', '', '', 'triangle', 'quadrilateral', 'pentagon', 'hexagon'];

const tapVertex: Geo4Family = {
  family: 'tapVertex',
  skill: 'Tap a vertex of a polygon (a point on a side or inside is not a vertex)',
  difficulties: ['basic'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 3, 5);
    const fig = polygonWithDecoys(r, n, { onSide: 1, inside: 1 });
    return selectQuestion(ctx, {
      family: 'tapVertex',
      promptKey: `${K}.ask.tapVertex.${SHAPE_NAME[n]}`,
      scene: fig.scene,
      target: 'point',
      max: 1,
      correctIds: fig.names,
      accepts: (chosen) => chosen.length === 1 && fig.names.includes(chosen[0]),
      solution: fig.names[0],
      ok: `${K}.fb.vertex.ok`,
      wrong: (chosen) => (fig.onSide.includes(chosen[0]) ? `${K}.fb.vertex.onSide` : fig.inside.includes(chosen[0]) ? `${K}.fb.vertex.inside` : `${K}.fb.vertex.choose`),
      marks: (chosen) => Object.fromEntries(chosen.map((id) => [id, 'wrong' as const])),
      answerText: fig.names[0],
    });
  },
};

const selectSide: Geo4Family = {
  family: 'selectSide',
  skill: 'Tap a side of a polygon (any side, or a named side)',
  difficulties: ['basic'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 3, 5);
    const named = chance(r);
    const scene = retry(60, () => {
      const pts = randomPolygon(r, n, 'convex', { margin: 60, minSide: 78 });
      return placeLabels(polygonSegments(pts, letters(r, n)));
    });
    const sides = scene.segments!.map((s) => s.id);
    if (!named) {
      return selectQuestion(ctx, {
        family: 'selectSide',
        promptKey: `${K}.ask.tapSide.${SHAPE_NAME[n]}`,
        scene,
        target: 'segment',
        max: 1,
        correctIds: sides,
        accepts: (chosen) => chosen.length === 1 && sides.includes(chosen[0]),
        solution: sides[0],
        ok: `${K}.fb.side.ok`,
        wrong: () => `${K}.fb.side.choose`,
        marks: () => ({}),
        answerText: sides[0].replace('-', ''),
      });
    }
    const target = pick(r, sides);
    const name = target.replace('-', '');
    return selectQuestion(ctx, {
      family: 'selectSide',
      promptKey: `${K}.ask.tapSideNamed`,
      promptParams: { side: name },
      scene,
      target: 'segment',
      max: 1,
      correctIds: [target],
      ok: `${K}.fb.side.ok`,
      wrong: (chosen) => ({ key: `${K}.fb.side.named`, params: { side: name, chosen: (chosen[0] ?? '').replace('-', '') } }),
      answerText: name,
    });
  },
};

const selectAllVertices: Geo4Family = {
  family: 'selectAllVertices',
  skill: 'Tap all the vertices of a polygon among other marked points',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const n = intIn(r, 4, 6);
    const fig = polygonWithDecoys(r, n, { onSide: intIn(r, 1, 2), inside: 1 });
    const decoys = [...fig.onSide, ...fig.inside];
    return selectQuestion(ctx, {
      family: 'selectAllVertices',
      promptKey: `${K}.ask.tapAllVertices`,
      noteKey: `${K}.note.selectAll`,
      scene: fig.scene,
      target: 'point',
      correctIds: fig.names,
      ok: `${K}.fb.vertices.ok`,
      wrong: (chosen) => (chosen.some((id) => decoys.includes(id)) ? `${K}.fb.vertices.decoy` : `${K}.fb.vertices.missing`),
      answerText: fig.names.join(', '),
    });
  },
};

// ---------------------------------------------------------------------- angles

const angleVertex: Geo4Family = {
  family: 'angleVertex',
  skill: 'Tap the vertex of an angle drawn with two rays',
  difficulties: ['basic'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const [a, b, c] = letters(r, 3);
    const names: [string, string, string] = [b, a, c];
    const degrees = pick(r, [between(r, 35, 70), between(r, 110, 150), 90]);
    const scene = retry(40, () => angleFig(r, degrees, { names }));
    return selectQuestion(ctx, {
      family: 'angleVertex',
      promptKey: `${K}.ask.angleVertex`,
      scene,
      target: 'point',
      max: 1,
      correctIds: [b],
      ok: `${K}.fb.angleVertex.ok`,
      wrong: () => ({ key: `${K}.fb.angleVertex.wrong`, params: { vertex: b } }),
      answerText: b,
    });
  },
};

const armsOfAngle: Geo4Family = {
  family: 'armsOfAngle',
  skill: 'Select the two sides (arms) that form a marked angle of a polygon',
  difficulties: ['intermediate'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const fig = retry(40, () => {
      const poly = anglePolygon(r, undefined, [4, 5]);
      const k = intIn(r, 0, poly.names.length - 1);
      const only = poly.names[k];
      return { poly, k, scene: polygonWithAngles(poly, [only]) };
    });
    const { poly, k, scene } = fig;
    const n = poly.names.length;
    const v = poly.names[k];
    const prev = poly.names[(k + n - 1) % n];
    const next = poly.names[(k + 1) % n];
    const arms = [sideId(prev, v), sideId(v, next)];
    return selectQuestion(ctx, {
      family: 'armsOfAngle',
      promptKey: `${K}.ask.armsOfAngle`,
      noteKey: `${K}.note.selectTwo`,
      scene,
      target: 'segment',
      max: 2,
      correctIds: arms,
      ok: `${K}.fb.arms.ok`,
      wrong: () => ({ key: `${K}.fb.arms.wrong`, params: { vertex: v, arms: `${prev}${v}, ${v}${next}` } }),
      answerText: `${prev}${v}, ${v}${next}`,
    });
  },
};

const KIND_PROMPT = { acute: 'acute', right: 'right', obtuse: 'obtuse' } as const;
type Kind = keyof typeof KIND_PROMPT;
const KINDS: Kind[] = ['acute', 'right', 'obtuse'];
const kindName = (k: Kind): string => nameKey(`${k}Angle`);

function degreesOfKind(r: Rand, k: Kind): number {
  return k === 'right' ? 90 : k === 'acute' ? between(r, 25, 66) : between(r, 116, 160);
}

const rightAngleChoice: Geo4Family = {
  family: 'rightAngleChoice',
  skill: 'Choose the drawing that shows a right angle',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const options = withLetters(shuffle(r, KINDS).map((k) => ({ id: k, scene: angleFig(r, degreesOfKind(r, k)) })));
    return choiceQuestion(ctx, {
      family: 'rightAngleChoice',
      promptKey: `${K}.ask.whichRight`,
      options,
      correct: 'right',
      columns: 2,
      why: (chosen) => `${K}.fb.angle.${chosen}`,
    });
  },
};

const angleKind: Geo4Family = {
  family: 'angleKind',
  skill: 'Say whether an angle is acute, right or obtuse',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const k = pick(r, KINDS);
    const scene =
      ctx.difficulty === 'basic'
        ? angleFig(r, degreesOfKind(r, k))
        : retry(60, () => {
            const poly = anglePolygon(r, k);
            const at = poly.kinds.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0);
            return polygonWithAngles(poly, [poly.names[pick(r, at)]]);
          });
    return choiceQuestion(ctx, {
      family: 'angleKind',
      promptKey: ctx.difficulty === 'basic' ? `${K}.ask.angleKind` : `${K}.ask.angleKindMarked`,
      scene,
      options: shuffle(r, KINDS).map((x) => ({ id: x, labelKey: kindName(x) })),
      correct: k,
      columns: 3,
      why: () => `${K}.fb.angle.${k}`,
      answerText: k,
    });
  },
};

const angleKindSelectAll: Geo4Family = {
  family: 'angleKindSelectAll',
  skill: 'Tap all the acute / right / obtuse angles of a polygon',
  difficulties: ['intermediate', 'advanced'],
  response: 'select',
  make: (ctx) => {
    const r = ctx.random;
    const want = pick(r, KINDS);
    const ns = ctx.difficulty === 'advanced' ? [5, 6] : [3, 4, 5];
    const built = retry(80, () => {
      const poly = anglePolygon(r, want, ns);
      return { poly, scene: polygonWithAngles(poly) };
    });
    const correctIds = built.poly.names.filter((_, i) => built.poly.kinds[i] === want).map(angleId);
    return selectQuestion(ctx, {
      family: 'angleKindSelectAll',
      promptKey: `${K}.ask.tapAngles.${KIND_PROMPT[want]}`,
      noteKey: `${K}.note.selectAll`,
      scene: built.scene,
      target: 'angle',
      correctIds,
      ok: `${K}.fb.angles.ok`,
      wrong: () => `${K}.fb.angles.${want}`,
      answerText: correctIds.map((id) => id.replace('ang-', '')).join(', '),
    });
  },
};

// ---------------------------------------------------------------- line pairs

type Relation = 'parallel' | 'perpendicular' | 'crossing';
const lineRelation: Geo4Family = {
  family: 'lineRelation',
  skill: 'Say whether two lines are parallel, perpendicular, or cross without a right angle',
  difficulties: ['basic'],
  response: 'choice',
  make: (ctx) => {
    const r = ctx.random;
    const rel = pick(r, ['parallel', 'perpendicular', 'crossing'] as Relation[]);
    const scene = twoLinesFig(r, rel === 'crossing' ? 'intersecting' : rel).scene;
    return choiceQuestion(ctx, {
      family: 'lineRelation',
      promptKey: `${K}.ask.lineRelation`,
      scene,
      options: (['parallel', 'perpendicular', 'crossing'] as Relation[]).map((x) => ({ id: x, labelKey: `${K}.option.relation.${x}` })),
      correct: rel,
      why: () => `${K}.fb.lines.${rel}`,
      answerText: rel,
    });
  },
};

export const FAMILIES_1: Geo4Family[] = [
  matchDefinition,
  matchIllustration,
  identifyObject,
  identifyByDescription,
  tapVertex,
  selectSide,
  selectAllVertices,
  angleVertex,
  armsOfAngle,
  rightAngleChoice,
  angleKind,
  angleKindSelectAll,
  lineRelation,
];

export { nameKey, defKey, explainKey, KINDS, SHAPE_NAME };

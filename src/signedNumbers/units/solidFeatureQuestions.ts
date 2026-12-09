/**
 * G7A-12 (V1), the cuboid and the cube: faces, edges and vertices, what can
 * and cannot be seen, opposite faces, equal parallel edges, the cube as a
 * special cuboid, the total length of the edges. Every figure is drawn from the
 * 3D model, hidden edges are the ones the model says no visible face touches,
 * and every number in a prompt is a measure of the drawn box.
 */
import { rat, mul, add } from '../rational';
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { EDGES, FACES, FACE_NAMES, VERTEX_NAMES, edgeByName, edgeTotalOf, edgeVisible, faceVisible, vertexVisible, type Vec } from '../solids/solidModel';
import { defineAlgUnit } from './algKit';
import { multiOf } from './planeKit';
import {
  K,
  T,
  SUMMARY,
  answer,
  askedLabel,
  boxFigure,
  chance,
  choiceOf,
  claimChoice,
  distinctDims,
  edgesOfAxis,
  givenLabel,
  makeFor,
  num,
  oneEdgePerAxis,
  pick,
  randomView,
  ri,
  shuffle,
  sound,
  traps,
  unitsOf,
  yesNo,
  type Ctx,
  type Option,
} from './solidKit';

const make = makeFor('cbSolid');
const Q = (name: string): string => K(`solid.q.${name}`);
const X = (name: string): string => K(`solid.x.${name}`);

export const SOLID_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['countParts', 'recognise', 'parallelLength', 'oppositeFace', 'isCube'],
  intermediate: ['edgeTotal', 'missingFromEdges', 'equalEdges', 'hiddenFeature', 'oppositeFace', 'parallelLength'],
  advanced: ['notToScale', 'cubeCondition', 'claimsCheck', 'missingFromEdges', 'hiddenFeature', 'equalEdges'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const SOLID_SKILLS: Record<string, string> = {
  countParts: 'Count the faces, edges and vertices of a cuboid, and those that can be seen or are hidden in a drawing',
  recognise: 'Recognise a cuboid among everyday objects and non-examples',
  parallelLength: 'Parallel edges of a cuboid are equal: the length of an edge from a parallel edge',
  oppositeFace: 'The face opposite a given face, told from the adjacent ones',
  isCube: 'A cube is a cuboid whose edges are all equal',
  edgeTotal: 'The total length of all 12 edges, 4(a + b + c)',
  missingFromEdges: 'A missing edge from the total edge length',
  equalEdges: 'Which edges are equal in length to a marked edge',
  hiddenFeature: 'Which vertices, edges or faces cannot be seen from this side',
  notToScale: 'A drawing is not a measurement: read the labels, not the picture',
  cubeCondition: 'A cube from its total edge length: edge and face',
  claimsCheck: 'Which statement about cuboids and cubes is true (and why the others fail)',
};

// --- basic -----------------------------------------------------------------------------------------------------------------

function countParts(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 7), ri(random, 2, 7), ri(random, 2, 7)];
    const view = randomView(random);
    const part = pick(random, ['faces', 'edges', 'vertices'] as const);
    const scope = pick(random, ['all', 'visible', 'hidden'] as const);
    const total = { faces: FACES.length, edges: EDGES.length, vertices: VERTEX_NAMES.length };
    const seen = {
      faces: FACES.filter((face) => faceVisible(face, view)).length,
      edges: EDGES.filter((edge) => edgeVisible(edge, view)).length,
      vertices: VERTEX_NAMES.filter((_, i) => vertexVisible(i, view)).length,
    };
    const value = scope === 'all' ? total[part] : scope === 'visible' ? seen[part] : total[part] - seen[part];
    const wrong: [number, string][] = [];
    if (scope === 'hidden') wrong.push([seen[part], T('countedVisible')]);
    if (scope === 'visible') wrong.push([total[part] - seen[part], T('countedHidden')], [total[part], T('countedAll')]);
    for (const other of ['faces', 'edges', 'vertices'] as const) if (other !== part) wrong.push([scope === 'all' ? total[other] : scope === 'visible' ? seen[other] : total[other] - seen[other], T('otherPart')]);
    return make(ctx, 'countParts', {
      promptKey: Q(`count.${scope}`),
      promptRefs: { part: { key: K(`part.${part}`) } },
      solid: boxFigure(random, dims, { view, summary: SUMMARY('cuboid') }),
      response: answer(value),
      explanationKey: X(`count.${scope}`),
      explanationValues: { value, seenFaces: seen.faces, seenEdges: seen.edges, seenVertices: seen.vertices },
      traps: traps(value, wrong),
      answerText: num(value),
    });
  });
}

const OBJECTS = {
  right: ['shoebox', 'cabinet', 'brick', 'dice'],
  wrong: ['ball', 'can', 'tent', 'cone'],
} as const;

function recognise(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const right = pick(random, OBJECTS.right);
  const wrongs = shuffle([...OBJECTS.wrong], random).slice(0, 3);
  const options: Option[] = [right, ...wrongs].map((id) => ({ id, labelKey: K(`obj.${id}`), right: id === right, why: id === right ? undefined : T(`obj.${id}`) }));
  const picked = choiceOf(options, random);
  return make(ctx, 'recognise', {
    promptKey: Q('recognise'),
    response: picked.response,
    explanationKey: X(right === 'dice' ? 'recogniseCube' : 'recognise'),
    explanationValues: { object: right },
    traps: picked.traps,
    answerText: right,
  });
}

function parallelLength(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, ctx.difficulty === 'basic' ? 9 : 14);
    const given = oneEdgePerAxis(random);
    const axis = pick(random, [0, 1, 2] as const);
    const asked = pick(random, edgesOfAxis(axis).filter((name) => name !== given[axis]));
    const { u } = unitsOf(random);
    const value = dims[axis];
    return make(ctx, 'parallelLength', {
      promptKey: Q('parallel'),
      promptValues: { u, edge: asked, partner: given[axis] },
      solid: boxFigure(random, dims, { letters: true, labels: [...given.map((edge) => givenLabel(edge, dims)), askedLabel(asked, dims)] }),
      response: answer(value),
      explanationKey: X('parallel'),
      explanationValues: { edge: asked, partner: given[axis], value, u },
      traps: traps(value, dims.filter((d) => d !== value).map((d) => [d, T('otherEdge')])),
      answerText: num(value),
    });
  });
}

function oppositeFace(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 9);
    const view = randomView(random);
    const visible = FACES.filter((face) => faceVisible(face, view));
    const face = pick(random, ctx.difficulty === 'basic' ? visible : FACES);
    const opposite = FACES[face.axis * 2 + (1 - face.side)];
    const adjacent = FACES.filter((f) => f.axis !== face.axis);
    const options: Option[] = [opposite, ...shuffle(adjacent, random).slice(0, 3)].map((f) => ({ id: f.name, right: f === opposite, why: f === opposite ? undefined : T('adjacentNotOpposite') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'oppositeFace', {
      promptKey: Q('opposite'),
      promptValues: { face: face.name },
      solid: boxFigure(random, dims, { view, letters: true, shade: [face.name] }),
      response: picked.response,
      explanationKey: X('opposite'),
      explanationValues: { face: face.name, opposite: opposite.name },
      traps: picked.traps,
      answerText: opposite.name,
    });
  });
}

function isCube(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 9);
    const b = ri(random, 2, 9);
    const kind = pick(random, ['cube', 'twoEqual', 'distinct'] as const);
    const dims: Vec = kind === 'cube' ? [a, a, a] : kind === 'twoEqual' ? [a, a, a === b ? a + 1 : b] : distinctDims(random, 2, 9);
    const cube = dims[0] === dims[1] && dims[1] === dims[2];
    const edges = oneEdgePerAxis(random);
    const { u } = unitsOf(random);
    const picked = yesNo(cube, { yes: T(kind === 'twoEqual' ? 'twoEqualNotCube' : 'notAllEqual'), no: T('cubeAllEqual') });
    return make(ctx, 'isCube', {
      promptKey: Q('isCube'),
      promptValues: { u },
      solid: boxFigure(random, dims, { labels: edges.map((edge) => givenLabel(edge, dims)) }),
      response: picked.response,
      explanationKey: X(cube ? 'isCubeYes' : 'isCubeNo'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2] },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

const halves = (random: () => number, min: number, max: number, allow: boolean): number => ri(random, min, max) + (allow && chance(random, 0.3) ? 0.5 : 0);

function edgeTotal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [halves(random, 2, 9, ctx.difficulty === 'advanced'), halves(random, 2, 9, ctx.difficulty === 'advanced'), ri(random, 2, 9)];
    const [a, b, c] = dims.map((d) => rat(Math.round(d * 2), 2));
    const value = edgeTotalOf(a, b, c);
    const sum = add(add(a, b), c);
    const { u } = unitsOf(random);
    return make(ctx, 'edgeTotal', {
      promptKey: Q('edgeTotal'),
      promptValues: { u },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('edgeTotal'),
      explanationValues: { a: num(a), b: num(b), c: num(c), sum: num(sum), value: num(value), u },
      steps: [display(`4 × (${num(a)} + ${num(b)} + ${num(c)}) = ${num(value)}`)],
      traps: traps(value, [
        [sum, T('sumThreeOnly')],
        [mul(rat(2), sum), T('twoEdgesEach')],
        [mul(rat(8), sum), T('eightEdges')],
        [mul(mul(a, b), c), T('volumeForEdges')],
        [mul(rat(2), add(add(mul(a, b), mul(a, c)), mul(b, c))), T('surfaceForEdges')],
      ]),
      answerText: num(value),
    });
  });
}

function missingFromEdges(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 9), ri(random, 2, 9), ri(random, 2, 9)];
    const total = 4 * (dims[0] + dims[1] + dims[2]);
    const edges = oneEdgePerAxis(random);
    const unknown = pick(random, [0, 1, 2] as const);
    const known = [0, 1, 2].filter((k) => k !== unknown);
    const { u } = unitsOf(random);
    const value = dims[unknown];
    const rest = known.reduce((s, k) => s + dims[k], 0);
    return make(ctx, 'missingFromEdges', {
      promptKey: Q('missingEdge'),
      promptValues: { total, u, edge: edges[unknown] },
      solid: boxFigure(random, dims, { letters: true, labels: [...known.map((k) => givenLabel(edges[k], dims)), askedLabel(edges[unknown], dims)] }),
      response: answer(value),
      explanationKey: X('missingEdge'),
      explanationValues: { total, quarter: total / 4, rest, value, u },
      steps: [display(`${total} ÷ 4 = ${total / 4}`), display(`${total / 4} − ${rest} = ${value}`)],
      traps: traps(value, [[total - rest, T('forgotQuarter')], [total / 4, T('forgotSubtract')], [total / 3 - rest, T('dividedByThree')], [total / 2 - rest, T('dividedByTwo')]]),
      answerText: num(value),
    });
  });
}

function equalEdges(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 12);
    const marked = pick(random, EDGES);
    const parallel = EDGES.filter((edge) => edge.axis === marked.axis && edge !== marked);
    const other = EDGES.filter((edge) => edge.axis !== marked.axis);
    const rightCount = ri(random, 2, 3);
    const chosenRight = shuffle(parallel, random).slice(0, rightCount);
    const chosenWrong = shuffle(other, random).slice(0, 6 - rightCount);
    const picked = multiOf([...chosenRight.map((edge) => ({ id: edge.name, right: true })), ...chosenWrong.map((edge) => ({ id: edge.name, right: false }))], random);
    // The lengths decide, not the picture: edges are equal to the marked one exactly when they have its length.
    for (const edge of [...chosenRight, ...chosenWrong]) if ((dims[edge.axis] === dims[marked.axis]) !== chosenRight.includes(edge)) throw new Error('equal length is not the same as parallel here');
    return make(ctx, 'equalEdges', {
      promptKey: Q('equalEdges'),
      promptValues: { edge: marked.name },
      solid: boxFigure(random, dims, { letters: true, hi: [marked.name] }),
      response: picked.response,
      explanationKey: X('equalEdges'),
      explanationValues: { edge: marked.name, parallel: parallel.map((e) => e.name).join(', ') },
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function hiddenFeature(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 9);
    const view = randomView(random);
    const part = pick(random, ['vertex', 'edge', 'face'] as const);
    const names = part === 'vertex' ? VERTEX_NAMES : part === 'edge' ? EDGES.map((e) => e.name) : FACE_NAMES;
    const seenOf = (name: string): boolean => (part === 'vertex' ? vertexVisible(VERTEX_NAMES.indexOf(name), view) : part === 'edge' ? edgeVisible(edgeByName(name), view) : faceVisible(FACES[FACE_NAMES.indexOf(name)], view));
    const hidden = names.filter((name) => !seenOf(name));
    const visible = names.filter(seenOf);
    const right = pick(random, hidden);
    const wrong = shuffle(visible, random).slice(0, 3);
    const picked = choiceOf([right, ...wrong].map((id) => ({ id, right: id === right, why: id === right ? undefined : T('visibleChosen') })), random);
    return make(ctx, 'hiddenFeature', {
      promptKey: Q(`hidden.${part}`),
      solid: boxFigure(random, dims, { view, letters: true, hideHidden: true }),
      response: picked.response,
      explanationKey: X(`hidden.${part}`),
      explanationValues: { name: right },
      traps: picked.traps,
      answerText: right,
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function notToScale(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 14);
    const edges = oneEdgePerAxis(random);
    const longest = [0, 1, 2].reduce((best, k) => (dims[k] > dims[best] ? k : best), 0);
    const picked = choiceOf(edges.map((edge, k) => ({ id: edge, right: k === longest, why: k === longest ? undefined : T('trustedPicture') })), random);
    return make(ctx, 'notToScale', {
      promptKey: Q('notToScale'),
      solid: boxFigure(random, dims, { letters: true, labels: edges.map((edge) => givenLabel(edge, dims)), drawDims: [1, 1, 1], notToScale: true }),
      response: picked.response,
      explanationKey: X('notToScale'),
      explanationValues: { edge: edges[longest], value: dims[longest] },
      traps: picked.traps,
      answerText: edges[longest],
    });
  });
}

function cubeCondition(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 9);
    const total = 12 * a;
    const askFace = chance(random);
    const { u, u2 } = unitsOf(random);
    const edge = pick(random, EDGES).name;
    const value = askFace ? a * a : a;
    return make(ctx, 'cubeCondition', {
      promptKey: Q(askFace ? 'cubeFace' : 'cubeEdge'),
      promptValues: { total, u, u2 },
      solid: boxFigure(random, [a, a, a], { letters: true, labels: [askedLabel(edge, [a, a, a])] }),
      response: answer(value),
      explanationKey: X(askFace ? 'cubeFace' : 'cubeEdge'),
      explanationValues: { total, a, value, u, u2 },
      steps: [display(`${total} ÷ 12 = ${a}`), ...(askFace ? [display(`${a} × ${a} = ${a * a}`)] : [])],
      traps: traps(value, askFace ? [[a, T('edgeNotArea')], [total / 4, T('perFourEdges')], [6 * a * a, T('surfaceForFace')]] : [[total / 4, T('perFourEdges')], [total / 6, T('perSixEdges')], [total / 8, T('perEightEdges')]]),
      answerText: num(value),
    });
  });
}

interface ClaimDef {
  id: string;
  holds: boolean;
  values?: Record<string, number>;
}

function claimsCheck(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 8);
    const b = a + ri(random, 1, 3);
    const cubic = chance(random);
    const dimsClaim: ClaimDef = cubic ? { id: 'dimsCube', holds: true, values: { a, b: a, c: a } } : { id: 'dimsCube', holds: false, values: { a, b: a, c: b } };
    const truths: ClaimDef[] = [{ id: 'cubeIsCuboid', holds: true }, { id: 'cubeSquares', holds: true }, { id: 'sixFaces', holds: true }];
    const falses: ClaimDef[] = [{ id: 'cuboidIsCube', holds: false }, { id: 'eightFaces', holds: false }, { id: 'twelveVertices', holds: false }, { id: 'rectSquares', holds: false }, { id: 'hiddenNotPart', holds: false }];
    const right = dimsClaim.holds ? dimsClaim : pick(random, truths);
    const wrong = shuffle(dimsClaim.holds ? falses : [dimsClaim, ...falses], random).slice(0, 3);
    const claims = shuffle([right, ...wrong], random).map((claim) => ({
      id: claim.id,
      labelKey: K(`solid.claim.${claim.id}`),
      ...(claim.values ? { labelValues: claim.values } : {}),
      holds: claim.id === right.id,
      why: claim.id === right.id ? undefined : T(`claim.${claim.id}`),
      ...(claim.values ? { whyValues: claim.values } : {}),
    }));
    const picked = claimChoice(claims, random);
    return make(ctx, 'claimsCheck', {
      promptKey: Q('claims'),
      response: picked.response,
      explanationKey: X(`claim.${right.id}`),
      explanationValues: right.values,
      traps: picked.traps,
      answerText: right.id,
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { countParts, recognise, parallelLength, oppositeFace, isCube, edgeTotal, missingFromEdges, equalEdges, hiddenFeature, notToScale, cubeCondition, claimsCheck };

export const solidUnit = defineAlgUnit({
  id: 'cbSolid',
  prefix: 'cuboidUnit.solid',
  unit: 'cbSolid',
  families: SOLID_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const solidActivity = solidUnit.activity;

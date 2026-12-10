/**
 * Cuboid unit, part 1 (G4G-06, B01-B09): what is and is not a cuboid, six panels that make one, faces,
 * edges and vertices (hidden ones too), and square faces (cube, 0, 2 or 6; never 3 or 4).
 */
import type { ChoiceOption, Geo4Family } from '../../question';
import { choiceQuestion } from '../polygons/common';
import { countQuestion } from '../area/common';
import {
  CUBOID_EDGES,
  CUBOID_FACES,
  VERTEX_IDS,
  hiddenEdgeIds,
  hiddenVertexIds,
  incidentEdges,
  incidentFaces,
  oppositeFace,
  panelOf,
  panelsFormCuboid,
  panelsOf,
  squareClassOf,
  squareFaceCount,
  vertexLetter,
  edgesOfFace,
  verticesOfFace,
  type Panel,
} from '../../../geometry/solids';
import { dimsText, exactSet, int, k, lengthLabel, pick, randomDims, randomView, shuffled, solidOf, solidPickQuestion, type Rand } from './common';

// --- B01-B03: everyday objects and panels ---------------------------------------------------------------------------------------

type ShapeKind = 'cuboid' | 'cube' | 'cylinder' | 'pyramid' | 'prism' | 'stepped';
interface ObjectDef {
  id: string;
  shape: ShapeKind;
}
const CUBOIDS: ObjectDef[] = [
  { id: 'shoebox', shape: 'cuboid' },
  { id: 'brick', shape: 'cuboid' },
  { id: 'book', shape: 'cuboid' },
  { id: 'fridge', shape: 'cuboid' },
  { id: 'tissueBox', shape: 'cuboid' },
  { id: 'matchbox', shape: 'cuboid' },
  { id: 'dice', shape: 'cube' },
  { id: 'giftBox', shape: 'cube' },
];
const OTHERS: Record<Exclude<ShapeKind, 'cuboid' | 'cube'>, string[]> = {
  cylinder: ['can', 'candle', 'drum'],
  pyramid: ['pyramidToy', 'pyramidCake'],
  prism: ['tent', 'chocolateBar', 'doorStop'],
  stepped: ['stairs', 'stepBlock'],
};
const OTHER_SHAPES = Object.keys(OTHERS) as (keyof typeof OTHERS)[];

const objectOption = (def: ObjectDef): ChoiceOption => ({ id: def.id, labelKey: k(`obj.${def.id}`), icon: def.shape });
const shapeOfObject = (id: string): ShapeKind => CUBOIDS.find((o) => o.id === id)?.shape ?? (OTHER_SHAPES.find((s) => OTHERS[s].includes(id)) as ShapeKind);

const recogniseCuboid: Geo4Family = {
  family: 'recogniseCuboid',
  skill: 'B01-B02: tell cuboid-shaped objects from cylinders, pyramids, triangular prisms and stepped solids',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const negative = difficulty !== 'basic' && r() < 0.5;
    const shapes = shuffled(r, OTHER_SHAPES);
    const others: ObjectDef[] = shapes.slice(0, negative ? 1 : 3).map((shape) => ({ id: pick(r, OTHERS[shape]), shape }));
    const cuboids = shuffled(r, CUBOIDS).slice(0, negative ? 3 : 1);
    const options = shuffled(r, [...cuboids, ...others].map(objectOption));
    const correct = negative ? others[0].id : cuboids[0].id;
    return choiceQuestion({
      id,
      family: 'recogniseCuboid',
      difficulty,
      promptKey: k(negative ? 'prompt.recogniseNot' : 'prompt.recognise'),
      options,
      correctId: correct,
      columns: 2,
      explain: (picked) => {
        const shape = shapeOfObject(picked ?? correct);
        return { messageKey: k(`fb.shape.${shape === 'cube' ? 'cuboid' : shape}`) };
      },
      answerText: String(options.findIndex((o) => o.id === correct) + 1),
    });
  },
};

const sixDifferent = (r: Rand): Panel[] => {
  for (;;) {
    const panels = Array.from({ length: 6 }, () => panelOf(int(r, 1, 8), int(r, 1, 8)));
    if (!panelsFormCuboid(panels)) return panels;
  }
};
/** A set that looks like the right one but is not: the right panels with one changed, or one size too many and one too few. */
const nearMiss = (r: Rand, panels: Panel[], how: 'change' | 'swap'): Panel[] => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const out = panels.map((p) => [...p] as Panel);
    const at = int(r, 0, 5);
    if (how === 'change') {
      const side = int(r, 0, 1);
      out[at][side] = Math.max(1, out[at][side] + (r() < 0.5 ? 1 : -1));
      out[at] = panelOf(out[at][0], out[at][1]);
    } else {
      const from = int(r, 0, 5);
      out[at] = [...out[from]] as Panel;
    }
    if (!panelsFormCuboid(out) && JSON.stringify(out.map((p) => p.join('x')).sort()) !== JSON.stringify(panels.map((p) => p.join('x')).sort())) return out;
  }
  return sixDifferent(r);
};

const panelsMakeBox: Geo4Family = {
  family: 'panelsMakeBox',
  skill: 'B03: choose the six rectangles that can build a cuboid (two of each of the three face sizes, squares included)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, difficulty === 'basic' ? 'distinct' : pick(r, ['distinct', 'two', 'two', 'cube'] as const), 1, 7);
    const right = panelsOf(dims);
    const wrongs: Panel[][] = [nearMiss(r, right, 'swap'), r() < 0.5 ? nearMiss(r, right, 'change') : sixDifferent(r)];
    const sets = shuffled(r, [right, ...wrongs]);
    const letters = ['a', 'b', 'c'];
    const options: ChoiceOption[] = sets.map((panels, i) => ({ id: letters[i], label: letters[i].toUpperCase(), panels: shuffled(r, panels) }));
    const formers = options.filter((o) => panelsFormCuboid(o.panels!) !== null);
    if (formers.length !== 1) throw new Error('panelsMakeBox: exactly one set must make a cuboid');
    const correct = formers[0].id;
    return choiceQuestion({
      id,
      family: 'panelsMakeBox',
      difficulty,
      promptKey: k('prompt.panels'),
      noteKey: k('note.panels'),
      options,
      correctId: correct,
      columns: 1,
      explain: (picked) => {
        const chosen = options.find((o) => o.id === picked);
        const made = panelsFormCuboid(chosen?.panels ?? right) ?? panelsFormCuboid(right)!;
        return picked === correct || picked === null
          ? { messageKey: k('fb.panels.ok'), messageParams: { dims: dimsText(made) } }
          : { messageKey: k('fb.panels.no'), messageParams: { dims: dimsText(panelsFormCuboid(right)!) } };
      },
      answerText: correct.toUpperCase(),
    });
  },
};

// --- B04-B06: faces, edges, vertices and how they meet -----------------------------------------------------------------------

type PartKind = 'faces' | 'edges' | 'vertices';
const PART_COUNT: Record<PartKind, number> = { faces: CUBOID_FACES.length, edges: CUBOID_EDGES.length, vertices: VERTEX_IDS.length };

const countParts: Geo4Family = {
  family: 'countParts',
  skill: 'B04-B06: count faces, edges and vertices of a cuboid, hidden ones included, and how many meet at a vertex or surround a face',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const vertex = pick(r, VERTEX_IDS);
    const face = pick(r, CUBOID_FACES);
    const relations: { key: string; n: number; params: Record<string, string> }[] = [
      { key: 'edgesAtVertex', n: incidentEdges(vertex).length, params: { v: vertexLetter(vertex) } },
      { key: 'facesAtVertex', n: incidentFaces(vertex).length, params: { v: vertexLetter(vertex) } },
      { key: 'edgesOfFace', n: edgesOfFace(face.id).length, params: { f: face.name } },
      { key: 'verticesOfFace', n: verticesOfFace(face.id).length, params: { f: face.name } },
    ];
    const relation = difficulty === 'basic' ? null : pick(r, relations);
    const part = pick(r, ['faces', 'edges', 'vertices'] as const);
    const n = relation ? relation.n : PART_COUNT[part];
    const q = countQuestion({
      id,
      family: 'countParts',
      difficulty,
      promptKey: k(relation ? `prompt.count.${relation.key}` : `prompt.count.${part}`),
      promptParams: relation ? relation.params : undefined,
      answer: n,
      feedbackKey: k(relation ? `fb.count.${relation.key}` : `fb.count.${part}`),
      feedbackParams: { n, ...(relation?.params ?? {}) },
    });
    return { ...q, solid: solidOf(dims, r, { mode: 'solid' }) };
  },
};

interface PickVariant {
  key: string;
  kind: 'face' | 'edge' | 'vertex';
  build: (r: Rand) => { params: Record<string, string>; correct: string[]; mode: 'solid' | 'transparent' | 'wireframe' };
}

const VARIANTS: PickVariant[] = [
  {
    key: 'allVertices',
    kind: 'vertex',
    build: () => ({ params: {}, correct: [...VERTEX_IDS], mode: 'wireframe' }),
  },
  {
    key: 'allFaces',
    kind: 'face',
    build: () => ({ params: {}, correct: CUBOID_FACES.map((f) => f.id), mode: 'solid' }),
  },
  {
    key: 'facesAtVertex',
    kind: 'face',
    build: (r) => {
      const v = pick(r, VERTEX_IDS);
      return { params: { v: vertexLetter(v) }, correct: incidentFaces(v), mode: 'transparent' };
    },
  },
  {
    key: 'edgesAtVertex',
    kind: 'edge',
    build: (r) => {
      const v = pick(r, VERTEX_IDS);
      return { params: { v: vertexLetter(v) }, correct: incidentEdges(v), mode: 'transparent' };
    },
  },
  {
    key: 'edgesOfFace',
    kind: 'edge',
    build: (r) => {
      const f = pick(r, CUBOID_FACES);
      return { params: { f: f.name }, correct: edgesOfFace(f.id), mode: 'transparent' };
    },
  },
  {
    key: 'verticesOfFace',
    kind: 'vertex',
    build: (r) => {
      const f = pick(r, CUBOID_FACES);
      return { params: { f: f.name }, correct: verticesOfFace(f.id), mode: 'transparent' };
    },
  },
  {
    key: 'oppositeFace',
    kind: 'face',
    build: (r) => {
      const f = pick(r, CUBOID_FACES);
      return { params: { f: f.name }, correct: [oppositeFace(f.id)], mode: 'transparent' };
    },
  },
];
const BASIC_PICKS = ['allVertices', 'allFaces', 'facesAtVertex', 'oppositeFace'];

const selectParts: Geo4Family = {
  family: 'selectParts',
  skill: 'B04-B09: select faces, edges and vertices on the solid, including hidden ones, and say which meet and which face is opposite',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const variant = pick(r, difficulty === 'basic' ? VARIANTS.filter((v) => BASIC_PICKS.includes(v.key)) : VARIANTS);
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const built = variant.build(r);
    return solidPickQuestion({
      id,
      family: 'selectParts',
      difficulty,
      promptKey: k(`prompt.select.${variant.key}`),
      promptParams: built.params,
      solid: solidOf(dims, r, { mode: built.mode }),
      kind: variant.kind,
      max: built.correct.length,
      solution: built.correct,
      answerText: built.params.v ?? built.params.f ?? '',
      judge: exactSet(built.correct, k(`fb.select.ok.${variant.key}`), built.params, () => ({ messageKey: k(`fb.select.no.${variant.key}`), messageParams: built.params })),
    });
  },
};

const hiddenParts: Geo4Family = {
  family: 'hiddenParts',
  skill: 'B05-B06: find the edges and the vertex that are hidden from the current viewpoint',
  difficulties: ['intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 7);
    const view = randomView(r);
    const edges = r() < 0.5;
    const correct = edges ? hiddenEdgeIds(view) : hiddenVertexIds(view);
    if (correct.length === 0) throw new Error('hiddenParts: every view hides something');
    return solidPickQuestion({
      id,
      family: 'hiddenParts',
      difficulty,
      promptKey: k(edges ? 'prompt.hiddenEdges' : 'prompt.hiddenVertices'),
      promptParams: { n: correct.length },
      solid: { dims, view, mode: 'solid' },
      kind: edges ? 'edge' : 'vertex',
      max: correct.length,
      solution: correct,
      answerText: String(correct.length),
      judge: exactSet(correct, k(`fb.hidden.ok.${edges ? 'edges' : 'vertices'}`), { n: correct.length }, () => ({ messageKey: k(`fb.hidden.no.${edges ? 'edges' : 'vertices'}`), messageParams: { n: correct.length } })),
    });
  },
};

// --- B07-B09: square faces ------------------------------------------------------------------------------------------------------

const squareFaces: Geo4Family = {
  family: 'squareFaces',
  skill: 'B07-B08: how many square faces a cuboid has, from its dimensions (0, 2 or 6; a square is a rectangle)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const kind = pick(r, ['distinct', 'two', 'two', 'cube'] as const);
    const dims = randomDims(r, kind, 1, 8);
    const labelled = difficulty === 'basic';
    const solid = labelled ? solidOf(dims, r, { labels: [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims)) }) : undefined;
    const n = squareFaceCount(dims);
    const q = countQuestion({
      id,
      family: 'squareFaces',
      difficulty,
      promptKey: k(labelled ? 'prompt.squareFaces.figure' : 'prompt.squareFaces.text'),
      promptParams: labelled ? undefined : { dims: dimsText(dims) },
      answer: n,
      feedbackKey: k(`fb.square.${squareClassOf(dims)}`),
      feedbackParams: { dims: dimsText(dims), n },
      mistakes: [1, 3, 4, 5].map((value) => ({ value, key: k('fb.square.impossible'), params: { dims: dimsText(dims), n } })),
    });
    return solid ? { ...q, solid } : q;
  },
};

const SQUARE_CLASS_OPTIONS: ChoiceOption[] = [
  { id: 'cube', labelKey: k('opt.cube') },
  { id: 'two', labelKey: k('opt.two') },
  { id: 'none', labelKey: k('opt.none') },
];

const cubeOrNot: Geo4Family = {
  family: 'cubeOrNot',
  skill: 'B09: a cube is a cuboid with six square faces; classify a cuboid by its square faces (cube, two, none)',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 1, 8);
    const cls = squareClassOf(dims);
    const q = choiceQuestion({
      id,
      family: 'cubeOrNot',
      difficulty,
      promptKey: k('prompt.cubeOrNot'),
      promptParams: { dims: dimsText(dims) },
      options: SQUARE_CLASS_OPTIONS,
      correctId: cls,
      columns: 1,
      explain: () => ({ messageKey: k(`fb.square.${cls}`), messageParams: { dims: dimsText(dims), n: squareFaceCount(dims) } }),
      answerText: cls,
    });
    return { ...q, solid: solidOf(dims, r, { labels: [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims)) }) };
  },
};

/** The numbers of square faces some cuboid has, found by looking at every box with dimensions up to 4 (never typed in). */
export const possibleSquareCounts = (): Map<number, [number, number, number]> => {
  const out = new Map<number, [number, number, number]>();
  for (let a = 1; a <= 4; a += 1) for (let b = 1; b <= 4; b += 1) for (let c = 1; c <= 4; c += 1) if (!out.has(squareFaceCount([a, b, c]))) out.set(squareFaceCount([a, b, c]), [a, b, c]);
  return out;
};

const impossibleSquares: Geo4Family = {
  family: 'impossibleSquares',
  skill: 'B09: can a cuboid have exactly 1, 3, 4 or 5 square faces? (no: square faces come in opposite pairs, and 6 means a cube)',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const n = pick(r, [0, 1, 2, 3, 4, 4, 5, 6]);
    const example = possibleSquareCounts().get(n);
    const possible = example !== undefined;
    return choiceQuestion({
      id,
      family: 'impossibleSquares',
      difficulty,
      promptKey: k('prompt.impossible'),
      promptParams: { n },
      options: [
        { id: 'yes', labelKey: k('opt.yesPossible') },
        { id: 'no', labelKey: k('opt.noPossible') },
      ],
      correctId: possible ? 'yes' : 'no',
      columns: 1,
      explain: () => ({ messageKey: k(possible ? 'fb.impossible.yes' : 'fb.impossible.no'), messageParams: { n, dims: example ? dimsText(example) : '' } }),
      answerText: possible ? 'yes' : 'no',
    });
  },
};

const buildSquares: Geo4Family = {
  family: 'buildSquares',
  skill: 'B09: choose dimensions so that a cuboid has exactly 0, 2 or 6 square faces',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const want = pick(r, [0, 2, 6]);
    const kinds = { 0: 'distinct', 2: 'two', 6: 'cube' } as const;
    const right = randomDims(r, kinds[want as 0 | 2 | 6], 1, 8);
    const others = shuffled(r, [0, 2, 6].filter((n) => n !== want));
    const distractors = others.map((n) => randomDims(r, kinds[n as 0 | 2 | 6], 1, 8));
    const all = shuffled(r, [right, ...distractors]);
    const options: ChoiceOption[] = all.map((dims, i) => ({ id: `o${i}`, label: dimsText(dims) }));
    const correct = options[all.indexOf(right)].id;
    // exactly one option has the wanted count
    if (all.filter((d) => squareFaceCount(d) === want).length !== 1) throw new Error('buildSquares: ambiguous options');
    return choiceQuestion({
      id,
      family: 'buildSquares',
      difficulty,
      promptKey: k('prompt.buildSquares'),
      promptParams: { n: want },
      options,
      correctId: correct,
      columns: 1,
      explain: (picked) => {
        const dims = picked ? all[options.findIndex((o) => o.id === picked)] : right;
        return { messageKey: k(`fb.square.${squareClassOf(dims)}`), messageParams: { dims: dimsText(dims), n: squareFaceCount(dims) } };
      },
      answerText: dimsText(right),
    });
  },
};

export const SHAPE_FAMILIES: Geo4Family[] = [recogniseCuboid, panelsMakeBox, countParts, selectParts, hiddenParts, squareFaces, cubeOrNot, impossibleSquares, buildSquares];

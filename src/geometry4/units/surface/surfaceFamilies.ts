/**
 * Surface area of a box (G4G-07, F01-F10): cover the faces with unit squares, the area of each face, the three pairs
 * of opposite faces, 2(ab + ac + bc) from visual pairs, comparing boxes, the cube and its reverse (divide by six, find
 * the square with a multiplication fact: no roots), wrapping and tiling, and the contrast with volume (p.177).
 * Every answer comes from the shared solid model (`src/geometry/solids`) and is cross-checked in the tests by counting
 * the unit squares of the solid itself.
 */
import type { ChoiceOption, Geo4Family } from '../../question';
import { choiceQuestion } from '../polygons/common';
import { countQuestion } from '../area/common';
import { lengthLabel, randomDims, randomView, solidOf, solidPickQuestion, exactSet, unknownLabel } from '../cuboids/common';
import {
  FACE_IDS,
  anySixTimesWorks,
  cubeEdgeFromSurface,
  cubeSurface,
  edgeById,
  axisGroup,
  faceDims,
  faceName,
  hiddenFaceIds,
  openSurfaceArea,
  pairAreas,
  surfaceArea,
  type Vec,
} from '../../../geometry/solids';
import { dimsText, evaluate, int, ks, multiQuestion, pick, prod, shuffled, show, sum, type Expr, type Rand } from './common';

const labelsOf = (r: Rand, dims: Vec) => [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims));
const areaOfFace = (face: string, dims: Vec): number => faceDims(face, dims).reduce((p, q) => p * q, 1);

/** A box with no "six times one face" coincidence, so the shortcut is plainly wrong for it. */
function plainBox(r: Rand, lo: number, hi: number, kind: 'distinct' | 'two' = 'distinct'): Vec {
  for (;;) {
    const dims = randomDims(r, kind, lo, hi);
    if (!anySixTimesWorks(dims)) return dims;
  }
}

// --- F02: cover a face with unit squares ------------------------------------------------------------------------------------------

const coverFace: Geo4Family = {
  family: 'coverFace',
  skill: 'F01-F02: count the unit squares that cover one face (a face is a rectangle of squares)',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const basic = difficulty === 'basic';
    const dims = randomDims(r, pick(r, ['distinct', 'distinct', 'two'] as const), 2, basic ? 4 : 8);
    const view = randomView(r);
    const hidden = hiddenFaceIds(view);
    const candidates = basic ? FACE_IDS.filter((f) => !hidden.includes(f)) : FACE_IDS;
    const face = pick(r, candidates);
    const [a, b] = faceDims(face, dims);
    const q = countQuestion({
      id,
      family: 'coverFace',
      difficulty,
      promptKey: ks(basic ? 'ask.cover.seen' : 'ask.cover.any'),
      promptParams: { face: faceName(face) },
      noteKey: ks('note.notToScale'),
      answer: a * b,
      feedbackKey: ks('fb.cover'),
      feedbackParams: { face: faceName(face), a, b, n: a * b },
      mistakes: [{ value: 2 * (a + b), key: ks('fb.coverEdge'), params: { face: faceName(face), a, b, n: a * b } }].filter((m) => m.value !== a * b),
    });
    return { ...q, solid: { dims, view, letters: true, unitGrid: basic, labels: labelsOf(r, dims) } };
  },
};

// --- F04-F07: select the faces of a given area -----------------------------------------------------------------------------------------

const selectByArea: Geo4Family = {
  family: 'selectByArea',
  skill: 'F04-F07: select every face with a given area (opposite faces come in equal pairs)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, difficulty === 'basic' ? 'distinct' : pick(r, ['distinct', 'two'] as const), 2, difficulty === 'advanced' ? 9 : 6);
    const target = pick(r, pairAreas(dims));
    const correct = FACE_IDS.filter((f) => areaOfFace(f, dims) === target);
    const params = { n: target, k: correct.length };
    return solidPickQuestion({
      id,
      family: 'selectByArea',
      difficulty,
      promptKey: ks('ask.pickArea'),
      promptParams: { n: target },
      noteKey: ks('note.notToScale'),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
      kind: 'face',
      max: 6,
      solution: correct,
      answerText: String(correct.length),
      judge: exactSet(correct, ks('fb.pickArea.ok'), params, () => ({ messageKey: ks('fb.pickArea.no'), messageParams: params })),
    });
  },
};

// --- F04-F06: the total, six faces counted ------------------------------------------------------------------------------------------

const totalSix: Geo4Family = {
  family: 'totalSix',
  skill: 'F03-F06: add the areas of all six faces (hidden ones too); pairs of opposite faces are equal',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    let dims: Vec;
    for (;;) {
      dims = difficulty === 'basic' ? plainBox(r, 1, 4) : difficulty === 'intermediate' ? plainBox(r, 2, 7) : plainBox(r, 2, 12, pick(r, ['distinct', 'two'] as const));
      if (surfaceArea(dims) <= 999) break;
    }
    const total = surfaceArea(dims);
    const [ab, ac, bc] = pairAreas(dims);
    const mistakes = [
      { value: ab + ac + bc, key: ks('fb.total.three') },
      { value: dims[0] * dims[1] * dims[2], key: ks('fb.total.volume') },
      { value: 6 * ab, key: ks('fb.total.six') },
    ].filter((m, i, all) => m.value !== total && m.value <= 999 && all.findIndex((x) => x.value === m.value) === i);
    const params = { dims: dimsText(dims), ab, ac, bc, half: ab + ac + bc, n: total };
    const q = countQuestion({
      id,
      family: 'totalSix',
      difficulty,
      promptKey: ks(difficulty === 'basic' ? 'ask.total.squares' : 'ask.total.plain'),
      noteKey: ks('note.notToScale'),
      answer: total,
      feedbackKey: ks('fb.total.ok'),
      feedbackParams: params,
      mistakes: mistakes.map((m) => ({ ...m, params })),
    });
    return { ...q, solid: solidOf(dims, r, { labels: labelsOf(r, dims), unitGrid: difficulty === 'basic', mode: 'transparent' }) };
  },
};

// --- F05-F06: which calculations give the surface area -------------------------------------------------------------------------------

const pairsStrategy: Geo4Family = {
  family: 'pairsStrategy',
  skill: 'F05-F07: recognise every correct way to add the faces (pairs, all six, 2(ab+ac+bc)); the three-face and volume mistakes are wrong',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const dims = plainBox(r, 2, difficulty === 'basic' ? 5 : 8);
    const [a, b, c] = dims;
    const ab = prod(a, b);
    const ac = prod(a, c);
    const bc = prod(b, c);
    const right: Expr[] = [
      sum(prod(2, ab), prod(2, ac), prod(2, bc)),
      prod(2, sum(ab, ac, bc)),
      sum(ab, ab, ac, ac, bc, bc),
      sum(prod(2, a, b), prod(2, a, c), prod(2, b, c)),
      prod(sum(ab, ac, bc), 2),
    ];
    const wrong: Expr[] = [
      sum(ab, ac, bc),
      prod(a, b, c),
      prod(6, ab),
      prod(2, sum(a, b, c)),
      sum(prod(2, ab), ac, bc),
      sum(prod(2, ab), prod(2, ac)),
    ];
    const total = surfaceArea(dims);
    // the verdict is the value of the expression, not which list it came from
    const wrongOnes = shuffled(r, wrong.filter((e) => evaluate(e) !== total));
    const rightOnes = shuffled(r, right.filter((e) => evaluate(e) === total));
    const nRight = difficulty === 'basic' ? 1 + int(r, 0, 1) : 2 + int(r, 0, 1);
    const nWrong = difficulty === 'advanced' ? 3 : 2;
    const chosen = shuffled(r, [...rightOnes.slice(0, nRight), ...wrongOnes.slice(0, nWrong)]);
    const options: ChoiceOption[] = chosen.map((expr, i) => ({ id: `o${i}`, label: show(expr) }));
    const correct = options.filter((_, i) => evaluate(chosen[i]) === total).map((o) => o.id);
    const params = { dims: dimsText(dims), n: total, ab: evaluate(ab), ac: evaluate(ac), bc: evaluate(bc), half: evaluate(sum(ab, ac, bc)) };
    const q = multiQuestion({
      id,
      family: 'pairsStrategy',
      difficulty,
      promptKey: ks('ask.pairs'),
      promptParams: { dims: dimsText(dims) },
      options,
      correct,
      columns: 2,
      explain: () => ({ messageKey: ks('fb.pairs'), messageParams: params }),
      answerText: String(correct.length),
    });
    return { ...q, solid: solidOf(dims, r, { labels: labelsOf(r, dims), unitGrid: false }) };
  },
};

// --- F06: compare boxes ------------------------------------------------------------------------------------------------------------------

/** Every box with whole dimensions a <= b <= c and a volume of exactly `volume`. */
export function boxesOfVolume(volume: number): Vec[] {
  const out: Vec[] = [];
  for (let a = 1; a * a * a <= volume; a += 1) {
    if (volume % a) continue;
    for (let b = a; a * b * b <= volume; b += 1) {
      if ((volume / a) % b) continue;
      out.push([a, b, volume / a / b]);
    }
  }
  return out;
}

const compareBoxes: Geo4Family = {
  family: 'compareBoxes',
  skill: 'F01, F06: compare the surface areas of boxes (estimate first), choose the least or the most; boxes of equal volume can differ',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const mode = pick(r, ['least', 'most'] as const);
    let boxes: Vec[];
    for (;;) {
      if (difficulty === 'advanced') {
        const pool = boxesOfVolume(pick(r, [24, 30, 36, 40, 48, 60]));
        boxes = shuffled(r, pool).slice(0, 3);
      } else {
        const n = difficulty === 'basic' ? 2 : 3;
        boxes = Array.from({ length: n }, () => randomDims(r, pick(r, ['distinct', 'two', 'distinct'] as const), 1, 8));
      }
      const areas = boxes.map(surfaceArea);
      const distinct = new Set(areas).size === areas.length;
      const apart = [...areas].sort((x, y) => x - y).every((v, i, s) => i === 0 || v - s[i - 1] >= 6);
      if (boxes.length >= 2 && distinct && apart) break;
    }
    const areas = boxes.map(surfaceArea);
    const best = mode === 'least' ? Math.min(...areas) : Math.max(...areas);
    const bestIndex = areas.indexOf(best);
    const options: ChoiceOption[] = boxes.map((dims, i) => ({ id: `b${i}`, label: dimsText(dims) }));
    const all = boxes.map((dims, i) => `${dimsText(dims)} → ${areas[i]}`).join(' ; ');
    return choiceQuestion({
      id,
      family: 'compareBoxes',
      difficulty,
      promptKey: ks(`ask.compare.${mode}`),
      options,
      correctId: `b${bestIndex}`,
      columns: boxes.length === 2 ? 2 : 3,
      answerText: dimsText(boxes[bestIndex]),
      explain: (picked) => ({ messageKey: ks(`fb.compare.${mode}`), messageParams: { all, best: dimsText(boxes[bestIndex]), n: best, picked: picked ? dimsText(boxes[Number(picked.slice(1))]) : '' } }),
    });
  },
};

// --- F07: square units -----------------------------------------------------------------------------------------------------------------------

const SCENES = ['paint', 'wrap', 'tiles', 'cardboard'] as const;
const unitsOfArea: Geo4Family = {
  family: 'unitsOfArea',
  skill: 'F07: surface area is measured in square units (cm², not cm or cm³)',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const scene = pick(r, SCENES);
    const order = shuffled(r, ['len', 'sq', 'cube']);
    return choiceQuestion({
      id,
      family: 'unitsOfArea',
      difficulty,
      promptKey: ks(`ask.units.${scene}`),
      options: order.map((u) => ({ id: u, labelKey: ks(`unit.${u}`) })),
      correctId: 'sq',
      columns: 3,
      answerText: 'cm²',
      explain: (picked) => ({ messageKey: ks(picked === 'len' ? 'fb.units.len' : picked === 'cube' ? 'fb.units.cube' : 'fb.units.ok') }),
    });
  },
};

// --- F08-F09: the cube -----------------------------------------------------------------------------------------------------------------------------

const cubeFromEdge: Geo4Family = {
  family: 'cubeFromEdge',
  skill: 'F08-F09: surface area of a cube from its edge: six equal faces, 6 × edge × edge',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const e = difficulty === 'basic' ? int(r, 2, 4) : int(r, 3, 12);
    const dims: Vec = [e, e, e];
    const total = cubeSurface(e);
    const params = { e, face: e * e, n: total };
    const q = countQuestion({
      id,
      family: 'cubeFromEdge',
      difficulty,
      promptKey: ks('ask.cubeEdge'),
      promptParams: { e },
      noteKey: ks('note.notToScale'),
      answer: total,
      feedbackKey: ks('fb.cubeEdge.ok'),
      feedbackParams: params,
      mistakes: [
        { value: e * e, key: ks('fb.cubeEdge.face'), params },
        { value: e * e * e, key: ks('fb.cubeEdge.volume'), params },
      ].filter((m) => m.value !== total),
    });
    return { ...q, solid: solidOf(dims, r, { labels: [lengthLabel(r, 0, dims)], unitGrid: difficulty === 'basic' && e <= 4 }) };
  },
};

const cubeReverse: Geo4Family = {
  family: 'cubeReverse',
  skill: 'F10: from the surface area of a cube to its edge: divide by 6, then find the number that times itself gives the face (multiplication facts, no roots)',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const e = difficulty === 'intermediate' ? int(r, 2, 6) : int(r, 4, 12);
    const total = cubeSurface(e);
    if (cubeEdgeFromSurface(total) !== e) throw new Error('cube reverse is inconsistent');
    const params = { s: total, face: total / 6, e };
    const dims: Vec = [e, e, e];
    const q = countQuestion({
      id,
      family: 'cubeReverse',
      difficulty,
      promptKey: ks('ask.cubeReverse'),
      promptParams: { s: total },
      noteKey: ks('note.notToScale'),
      answer: e,
      feedbackKey: ks('fb.cubeReverse.ok'),
      feedbackParams: params,
      mistakes: [{ value: total / 6, key: ks('fb.cubeReverse.face'), params }].filter((m) => m.value <= 999 && m.value !== e),
    });
    const edge = edgeById(axisGroup(0)[0]).name;
    return { ...q, solid: solidOf(dims, r, { labels: [unknownLabel(edge, dims, 0)] }) };
  },
};

// --- F08: wrapping and tiling --------------------------------------------------------------------------------------------------------------------

const wrapping: Geo4Family = {
  family: 'wrapping',
  skill: 'F08, F04: tiles, paper or paint over a whole box, or over a box without its lid (five faces)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const open = difficulty !== 'basic' && r() < (difficulty === 'advanced' ? 0.7 : 0.4);
    const dims = plainBox(r, 2, difficulty === 'basic' ? 4 : difficulty === 'intermediate' ? 7 : 10);
    const closed = surfaceArea(dims);
    const answer = open ? openSurfaceArea(dims, 0) : closed;
    const scene = pick(r, ['gift', 'tank', 'crate'] as const);
    const kind = open ? 'open' : 'closed';
    const params = { dims: dimsText(dims), lid: dims[0] * dims[1], closed, n: answer };
    const q = countQuestion({
      id,
      family: 'wrapping',
      difficulty,
      promptKey: ks(`ask.wrap.${kind}.${scene}`),
      promptParams: { dims: dimsText(dims), open: dimsText([dims[0], dims[1]]) },
      answer,
      unit: 'cm2',
      feedbackKey: ks(`fb.wrap.${kind}`),
      feedbackParams: params,
      mistakes: open ? [{ value: closed, key: ks('fb.wrap.forgotLid'), params }] : [],
    });
    return { ...q, solid: solidOf(dims, r, { labels: labelsOf(r, dims), mode: 'transparent' }) };
  },
};

// --- F03: six times one face --------------------------------------------------------------------------------------------------------------------------

const sixFacesCube: Geo4Family = {
  family: 'sixFacesCube',
  skill: 'F03: six times one face is the surface area only when all six faces are equal (a cube)',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const e = int(r, 2, 6);
    const cube: Vec = [e, e, e];
    const others = [plainBox(r, 2, 7), plainBox(r, 2, 7, 'two')].filter((d) => dimsText(d) !== dimsText(cube));
    const boxes = shuffled(r, [cube, ...others.slice(0, 2)]);
    const options: ChoiceOption[] = boxes.map((dims, i) => ({ id: `b${i}`, label: dimsText(dims) }));
    const right = boxes.findIndex((d) => d[0] === d[1] && d[1] === d[2]);
    return choiceQuestion({
      id,
      family: 'sixFacesCube',
      difficulty,
      promptKey: ks('ask.sixCube'),
      options,
      correctId: `b${right}`,
      columns: 3,
      answerText: dimsText(boxes[right]),
      explain: (picked) => {
        const dims = picked ? boxes[Number(picked.slice(1))] : boxes[right];
        const [ab] = pairAreas(dims);
        return { messageKey: ks('fb.sixCube'), messageParams: { dims: dimsText(dims), six: 6 * ab, n: surfaceArea(dims), cube: dimsText(boxes[right]) } };
      },
    });
  },
};

const sixFacesFix: Geo4Family = {
  family: 'sixFacesFix',
  skill: 'F03, F04: find and repair the mistake of multiplying one face by six on a box whose faces differ',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = plainBox(r, 2, difficulty === 'advanced' ? 9 : 6);
    const face = pick(r, pairAreas(dims));
    const total = surfaceArea(dims);
    const params = { dims: dimsText(dims), face, six: 6 * face, n: total };
    const q = countQuestion({
      id,
      family: 'sixFacesFix',
      difficulty,
      promptKey: ks('ask.sixFix'),
      promptParams: { dims: dimsText(dims), face, six: 6 * face },
      answer: total,
      feedbackKey: ks('fb.sixFix.ok'),
      feedbackParams: params,
      mistakes: [{ value: 6 * face, key: ks('fb.sixFix.same'), params }].filter((m) => m.value <= 999),
    });
    return { ...q, solid: solidOf(dims, r, { labels: labelsOf(r, dims) }) };
  },
};

// --- p.177: covering or filling --------------------------------------------------------------------------------------------------------------------------

const SURFACE_ITEMS = ['paintOutside', 'wrapGift', 'cardboardBox', 'tilePool'] as const;
const VOLUME_ITEMS = ['fillWater', 'sandBox', 'cubesInside'] as const;
const contrast: Geo4Family = {
  family: 'contrast',
  skill: 'p.177: surface area covers the outside (square units); volume fills the inside (cubic units)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const wantSurface = r() < 0.5;
    const right = pick(r, wantSurface ? SURFACE_ITEMS : VOLUME_ITEMS);
    const wrong = shuffled(r, wantSurface ? VOLUME_ITEMS : SURFACE_ITEMS).slice(0, 2);
    const items = shuffled(r, [right, ...wrong]);
    return choiceQuestion({
      id,
      family: 'contrast',
      difficulty,
      promptKey: ks(`ask.contrast.${wantSurface ? 'surface' : 'volume'}`),
      options: items.map((item) => ({ id: item, labelKey: ks(`contrast.${item}`) })),
      correctId: right,
      columns: 1,
      answerText: right,
      explain: () => ({ messageKey: ks(`fb.contrast.${wantSurface ? 'surface' : 'volume'}`) }),
    });
  },
};

// --- F04-F05: from the three face areas ------------------------------------------------------------------------------------------------------------------

const faceAreasSum: Geo4Family = {
  family: 'faceAreasSum',
  skill: 'F04-F05: two faces of each of three areas: the surface area is twice the sum',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = plainBox(r, 2, difficulty === 'advanced' ? 9 : 6);
    const [x, y, z] = shuffled(r, pairAreas(dims));
    const total = surfaceArea(dims);
    const params = { x, y, z, half: x + y + z, n: total };
    return countQuestion({
      id,
      family: 'faceAreasSum',
      difficulty,
      promptKey: ks('ask.areasSum'),
      promptParams: { x, y, z },
      answer: total,
      feedbackKey: ks('fb.areasSum.ok'),
      feedbackParams: params,
      mistakes: [{ value: x + y + z, key: ks('fb.areasSum.once'), params }],
    });
  },
};

export const SURFACE_FAMILIES: Geo4Family[] = [
  coverFace,
  selectByArea,
  totalSix,
  pairsStrategy,
  compareBoxes,
  unitsOfArea,
  cubeFromEdge,
  cubeReverse,
  wrapping,
  sixFacesCube,
  sixFacesFix,
  contrast,
  faceAreasSum,
];

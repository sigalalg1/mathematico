/**
 * Volume of solids made of unit cubes and of boxes (G4G-08, V01-V23): counting cubes (hidden ones too, always with the
 * plan of the heights printed, so a count never depends on guessing behind a silhouette), cuboid or not, comparing and
 * estimating, the cubic centimetre, boxes of equal volume (every valid box is accepted, turned copies are not "different"),
 * capacity of an open net, solid versus inside, layers and the product of the dimensions, missing dimensions and the
 * integer side of a square or cube (multiplication facts, no roots), surface area versus volume, enough volume versus a
 * real fit, what is left, identical cubes that fill a box exactly, and doubling the dimensions (x2, x4, x8).
 * Every answer is computed by the shared solid engine (`src/geometry/solids`); the generators only pick seeded whole numbers.
 */
import type { Geo4Family } from '../../question';
import {
  boundingBox,
  boxCells,
  boxNets,
  boxVolume,
  boxWithout,
  checkOpenBoxNet,
  countVoxels,
  cubeEdge,
  decodePlan,
  encodePlan,
  hiddenCount,
  insideDims,
  isCuboidSolid,
  layerCounts,
  matchesBox,
  missingDimension,
  netConnected,
  packVerdict,
  planVoxels,
  randomPlan,
  sameBox,
  scaleBox,
  sortedDims,
  squareSide,
  surfaceArea,
  tilingCount,
  tilingEdges,
  transformNet,
  visibleVoxels,
  boxesOfVolume,
  volumeFactor,
  type NetRect,
  type Vec,
} from '../../../geometry/solids';
import { axisGroup, edgeById } from '../../../geometry/solids';
import { lengthLabel, randomDims, solidOf, unknownLabel } from '../cuboids/common';
import { YES_NO, choiceQuestion, dimsQuestion, dimsText, int, kv, numQuestion, pick, planQuestion, shuffled, stackView, type Rand } from './common';

const labelsOf = (r: Rand, dims: Vec) => [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims));

// --- V01-V02: count the cubes, hidden ones too -----------------------------------------------------------------------------

const countCubes: Geo4Family = {
  family: 'countCubes',
  skill: 'V01-V02: count the unit cubes of a solid, the hidden ones too (the heights of the columns are printed)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const [cols, rows, high] = difficulty === 'basic' ? [2, 2, 2] : difficulty === 'intermediate' ? [3, 2, 3] : [3, 3, 4];
    let plan = randomPlan(r, cols, rows, high);
    let view = stackView(r);
    // a solid that really hides a cube (not for the first level), so seeing and counting differ
    for (let tries = 0; tries < 60 && difficulty !== 'basic' && hiddenCount(planVoxels(plan), view) === 0; tries += 1) {
      plan = randomPlan(r, cols, rows, high);
      view = stackView(r);
    }
    const cells = planVoxels(plan);
    const total = countVoxels(cells);
    const seen = visibleVoxels(cells, view).length;
    const params = { n: total, seen, hidden: total - seen };
    return {
      ...numQuestion({
        id,
        family: 'countCubes',
        difficulty,
        promptKey: kv('ask.countCubes'),
        noteKey: kv('note.planUse'),
        answer: total,
        feedbackKey: kv('fb.countCubes.ok'),
        feedbackParams: params,
        mistakes: [{ value: seen, key: kv('fb.countCubes.seen'), params }].filter((m) => m.value !== total),
      }),
      voxels: { cells, view, plan },
    };
  },
};

// --- V09-V10: layers ---------------------------------------------------------------------------------------------------------

const layersBox: Geo4Family = {
  family: 'layersBox',
  skill: 'V09-V10: the cubes in one layer, the number of layers, and the total: length × width × height',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const hi = difficulty === 'basic' ? 4 : difficulty === 'intermediate' ? 5 : 6;
    const dims = randomDims(r, pick(r, ['distinct', 'distinct', 'two'] as const), 2, hi);
    const cells = boxCells(dims);
    const layers = layerCounts(cells);
    const ask = difficulty === 'advanced' ? 'total' : pick(r, ['layer', 'layers', 'total'] as const);
    const answer = ask === 'layer' ? layers[0] : ask === 'layers' ? layers.length : countVoxels(cells);
    const plan = Array.from({ length: dims[1] }, () => Array(dims[0]).fill(dims[2]));
    const params = { dims: dimsText(dims), layer: layers[0], layers: layers.length, n: countVoxels(cells) };
    return {
      ...numQuestion({
        id,
        family: 'layersBox',
        difficulty,
        promptKey: kv(`ask.layers.${ask}`),
        answer,
        feedbackKey: kv(`fb.layers.${ask}`),
        feedbackParams: params,
        mistakes: ask === 'total' ? [{ value: layers[0] + layers.length, key: kv('fb.layers.added'), params }] : [],
      }),
      voxels: { cells, view: stackView(r), plan },
    };
  },
};

// --- V03: cuboid or not ---------------------------------------------------------------------------------------------------------

const isCuboid: Geo4Family = {
  family: 'isCuboid',
  skill: 'V03: is this solid a cuboid? Its cubes must fill the whole box around it (a missing cube means it is not)',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const wantYes = r() < 0.5;
    for (;;) {
      const dims = randomDims(r, pick(r, ['distinct', 'two', 'cube'] as const), 2, 4);
      const gone: [number, number, number][] = [];
      if (!wantYes) {
        const missing = difficulty === 'basic' ? 1 : int(r, 1, 2);
        // take cubes from the tops of columns, so nothing floats
        for (let i = 0; i < missing; i += 1) gone.push([int(r, 0, dims[0] - 1), int(r, 0, dims[1] - 1), dims[2] - 1]);
      }
      const cells = boxWithout(dims, gone);
      const verdict = isCuboidSolid(cells);
      if (verdict !== wantYes) continue;
      const plan = Array.from({ length: dims[1] }, (_, y) => Array.from({ length: dims[0] }, (_, x) => (gone.some((g) => g[0] === x && g[1] === y) ? dims[2] - 1 : dims[2])));
      // the printed plan must describe the solid (a column holds at most one removed cube)
      if (new Set(gone.map((g) => `${g[0]},${g[1]}`)).size !== gone.length) continue;
      const box = boundingBox(cells).dims;
      const params = { dims: dimsText(box), n: countVoxels(cells), full: boxVolume(box), missing: boxVolume(box) - countVoxels(cells) };
      const q = choiceQuestion({
        id,
        family: 'isCuboid',
        difficulty,
        promptKey: kv('ask.isCuboid'),
        options: YES_NO,
        correctId: verdict ? 'yes' : 'no',
        columns: 2,
        answerText: verdict ? 'yes' : 'no',
        explain: () => ({ messageKey: kv(verdict ? 'fb.isCuboid.yes' : 'fb.isCuboid.no'), messageParams: params }),
      });
      return { ...q, voxels: { cells, view: stackView(r), plan } };
    }
  },
};

// --- V04: compare and estimate ----------------------------------------------------------------------------------------------------

const compareVolumes: Geo4Family = {
  family: 'compareVolumes',
  skill: 'V04: compare the volumes of boxes (estimate first, then calculate); a longer box is not always the bigger one',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const mode = pick(r, ['most', 'least'] as const);
    const n = difficulty === 'basic' ? 2 : 3;
    let boxes: Vec[];
    for (;;) {
      boxes = Array.from({ length: n }, () => randomDims(r, pick(r, ['distinct', 'two', 'distinct'] as const), 1, difficulty === 'advanced' ? 9 : 6));
      const volumes = boxes.map(boxVolume);
      const sorted = [...volumes].sort((a, b) => a - b);
      if (new Set(volumes).size === n && sorted.every((v, i) => i === 0 || v - sorted[i - 1] >= 4)) break;
    }
    const volumes = boxes.map(boxVolume);
    const best = mode === 'most' ? Math.max(...volumes) : Math.min(...volumes);
    const bestIndex = volumes.indexOf(best);
    const all = boxes.map((b, i) => `${dimsText(b)} → ${volumes[i]}`).join(' ; ');
    return choiceQuestion({
      id,
      family: 'compareVolumes',
      difficulty,
      promptKey: kv(`ask.compare.${mode}`),
      options: boxes.map((b, i) => ({ id: `b${i}`, label: dimsText(b) })),
      correctId: `b${bestIndex}`,
      columns: n === 2 ? 2 : 3,
      answerText: dimsText(boxes[bestIndex]),
      explain: () => ({ messageKey: kv(`fb.compare.${mode}`), messageParams: { all, best: dimsText(boxes[bestIndex]), n: best } }),
    });
  },
};

// --- V05: the cubic centimetre --------------------------------------------------------------------------------------------------------

const cubicCm: Geo4Family = {
  family: 'cubicCm',
  skill: 'V05: a cubic centimetre is a cube 1 cm × 1 cm × 1 cm; volume is measured in cubic units',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const variant = pick(r, ['which', 'unit'] as const);
    const order = shuffled(r, variant === 'which' ? ['cube', 'square', 'big'] : ['len', 'sq', 'cube']);
    return choiceQuestion({
      id,
      family: 'cubicCm',
      difficulty,
      promptKey: kv(`ask.cubicCm.${variant}`),
      options: order.map((o) => ({ id: o, labelKey: kv(`opt.cubicCm.${variant}.${o}`) })),
      correctId: variant === 'which' ? 'cube' : 'cube',
      columns: 3,
      answerText: 'cm³',
      explain: (picked) => ({ messageKey: kv(picked === null || picked === 'cube' ? `fb.cubicCm.${variant}.ok` : `fb.cubicCm.${variant}.${picked}`) }),
    });
  },
};

// --- V06: boxes of equal volume ---------------------------------------------------------------------------------------------------------

const VOLUMES_EQUAL = { basic: [12, 16, 18, 24], intermediate: [20, 24, 30, 36], advanced: [36, 48, 60, 40] } as const;

const sameVolume: Geo4Family = {
  family: 'sameVolume',
  skill: 'V06: build a different box with the same volume (every box with that volume is right; turning a box does not make a new one)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'dims',
  make: ({ random: r, difficulty, id }) => {
    const volume = pick(r, VOLUMES_EQUAL[difficulty]);
    const given = pick(r, boxesOfVolume(volume).filter((b) => b[2] <= 20));
    const shownDims = shuffled(r, given) as Vec;
    const others = boxesOfVolume(volume).filter((b) => !sameBox(b, given) && b[2] <= 20);
    const alt = pick(r, others);
    const params = { dims: dimsText(shownDims), v: volume };
    return {
      ...dimsQuestion({
        id,
        family: 'sameVolume',
        difficulty,
        promptKey: kv('ask.sameVolume'),
        promptParams: params,
        noteKey: kv('note.notToScale'),
        max: 20,
        solution: alt,
        judge: (dims) => {
          const product = boxVolume(dims);
          if (product !== volume) return { correct: false, messageKey: kv('fb.sameVolume.volume'), messageParams: { ...params, dims: dimsText(dims), n: product } };
          if (sameBox(dims, given)) return { correct: false, messageKey: kv('fb.sameVolume.same'), messageParams: { ...params, dims: dimsText(dims) } };
          return { correct: true, messageKey: kv('fb.sameVolume.ok'), messageParams: { ...params, dims: dimsText(dims), n: product } };
        },
        invalid: { messageKey: kv('fb.invalidBox') },
        answerText: dimsText(alt),
      }),
      solid: solidOf(shownDims, r, { labels: labelsOf(r, shownDims) }),
    };
  },
};

// --- V07: capacity from an open net -----------------------------------------------------------------------------------------------------

/**
 * The capacity (in unit cubes) of the open box a five-panel net folds into, from the net alone: every set of three
 * dimensions that occur among the panels is tried against the open-box validator. Null when no set, or two sets with
 * different volumes, work. It does not use the dimensions the net was made from.
 */
export function capacityOfOpenNet(rects: readonly NetRect[]): number | null {
  const sizes = [...new Set(rects.flatMap((r) => [r.w, r.h]))];
  const volumes = new Set<number>();
  for (const a of sizes) for (const b of sizes) for (const c of sizes) if (checkOpenBoxNet(rects, [a, b, c]).ok) volumes.add(a * b * c);
  return volumes.size === 1 ? [...volumes][0] : null;
}

/** An open five-panel net of the box `dims`: a net of the closed box with one leaf panel removed, turned or flipped. */
export function openNetOf(r: Rand, dims: Vec): NetRect[] {
  for (let tries = 0; tries < 200; tries += 1) {
    const full = pick(r, boxNets(dims));
    for (const i of shuffled(r, [0, 1, 2, 3, 4, 5])) {
      const rest = full.filter((_, j) => j !== i);
      if (netConnected(rest) && checkOpenBoxNet(rest, dims).ok) return transformNet(rest, int(r, 0, 3), r() < 0.5);
    }
  }
  throw new Error('no open net found');
}

const openNetCapacity: Geo4Family = {
  family: 'openNetCapacity',
  skill: 'V07: how much does a box without a lid hold? read the dimensions from the five panels of its net (thin walls)',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, pick(r, ['distinct', 'two'] as const), 2, difficulty === 'intermediate' ? 4 : 5);
    const rects = openNetOf(r, dims);
    const answer = capacityOfOpenNet(rects);
    if (answer !== boxVolume(dims)) throw new Error('the open net does not determine its box');
    const params = { dims: dimsText(dims), n: answer };
    return {
      ...numQuestion({
        id,
        family: 'openNetCapacity',
        difficulty,
        promptKey: kv('ask.openNet'),
        noteKey: kv('note.thinWalls'),
        answer,
        unit: 'cm3',
        feedbackKey: kv('fb.openNet'),
        feedbackParams: params,
      }),
      net: { rects, grid: true },
    };
  },
};

// --- V08: capacity versus the solid --------------------------------------------------------------------------------------------------------

const capacityInside: Geo4Family = {
  family: 'capacityInside',
  skill: 'V08: the capacity of a hollow box is its inside, not its outside (the walls take room); inside measurements are given or found',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const inside = randomDims(r, pick(r, ['distinct', 'two'] as const), 2, difficulty === 'advanced' ? 9 : 5);
    const outside = inside.map((d) => d + 2) as Vec;
    if (insideDims(outside, 1).join() !== inside.join()) throw new Error('wall arithmetic');
    const capacity = boxVolume(inside);
    const given = difficulty === 'basic' ? 'inside' : 'outside';
    const params = { out: dimsText(outside), inn: dimsText(inside), n: capacity, outer: boxVolume(outside) };
    return {
      ...numQuestion({
        id,
        family: 'capacityInside',
        difficulty,
        promptKey: kv(`ask.capacity.${given}`),
        promptParams: given === 'inside' ? { inn: dimsText(inside), out: dimsText(outside) } : { out: dimsText(outside) },
        noteKey: kv('note.notToScale'),
        answer: capacity,
        unit: 'cm3',
        feedbackKey: kv(`fb.capacity.${given}`),
        feedbackParams: params,
        mistakes: [{ value: boxVolume(outside), key: kv('fb.capacity.outer'), params }],
      }),
      solid: solidOf(outside, r, { labels: labelsOf(r, outside) }),
    };
  },
};

// --- V09-V12: volume of a box ----------------------------------------------------------------------------------------------------------

const boxVolumeFamily: Geo4Family = {
  family: 'boxVolume',
  skill: 'V09-V12: volume of a cuboid or a cube = length × width × height; read the three dimensions even when edges repeat',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const kind = difficulty === 'basic' ? pick(r, ['distinct', 'cube'] as const) : pick(r, ['distinct', 'two', 'cube'] as const);
    const dims = randomDims(r, kind, 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 8 : 12);
    // redundant labels: a second edge of the same length is labelled too, and a cube has one label for all its edges
    const labels = kind === 'cube' ? [lengthLabel(r, 0, dims)] : [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims));
    if (difficulty !== 'basic' && kind !== 'cube') {
      const first = labels[0];
      const second = axisGroup(0).map((e) => edgeById(e).name).find((name) => name !== first.edge);
      if (second) labels.push({ edge: second, text: first.text, value: first.value });
    }
    const volume = boxVolume(dims);
    const params = { dims: dimsText(dims), n: volume, layer: dims[0] * dims[1] };
    const total = surfaceArea(dims);
    return {
      ...numQuestion({
        id,
        family: 'boxVolume',
        difficulty,
        promptKey: kv(kind === 'cube' ? 'ask.volume.cube' : 'ask.volume.box'),
        promptParams: kind === 'cube' ? { e: dims[0] } : undefined,
        noteKey: kv('note.notToScale'),
        answer: volume,
        unit: 'cm3',
        feedbackKey: kv('fb.vol.ok'),
        feedbackParams: params,
        mistakes: [
          { value: total, key: kv('fb.vol.surface'), params: { ...params, s: total } },
          { value: dims[0] + dims[1] + dims[2], key: kv('fb.vol.sum'), params },
        ].filter((m) => m.value !== volume),
      }),
      solid: solidOf(dims, r, { labels, unitGrid: difficulty === 'basic' && volume <= 60 }),
    };
  },
};

// --- V13: any order ----------------------------------------------------------------------------------------------------------------------------

const buildBox: Geo4Family = {
  family: 'buildBox',
  skill: 'V13: build a box with a stated volume and one stated edge (the other two edges can be any pair that multiplies right, in any order)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'dims',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 7 : 9);
    const edge = pick(r, dims);
    const volume = boxVolume(dims);
    const params = { e: edge, v: volume };
    return dimsQuestion({
      id,
      family: 'buildBox',
      difficulty,
      promptKey: kv('ask.buildBox'),
      promptParams: params,
      max: 20,
      solution: dims,
      judge: (built) => {
        const product = boxVolume(built);
        if (!built.includes(edge)) return { correct: false, messageKey: kv('fb.buildBox.edge'), messageParams: { ...params, dims: dimsText(built) } };
        if (product !== volume) return { correct: false, messageKey: kv('fb.buildBox.volume'), messageParams: { ...params, dims: dimsText(built), n: product } };
        return { correct: matchesBox(built, volume, edge), messageKey: kv('fb.buildBox.ok'), messageParams: { ...params, dims: dimsText(built) } };
      },
      invalid: { messageKey: kv('fb.invalidBox') },
      answerText: dimsText(dims),
    });
  },
};

// --- V14-V15: the missing dimension --------------------------------------------------------------------------------------------------------

const missingDim: Geo4Family = {
  family: 'missingDim',
  skill: 'V14-V15: a box with a known volume and two known edges: find the third (divide, or ask which number times the base gives the volume)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 8 : 12);
    const unknownAxis = pick(r, [0, 1, 2] as const);
    const known = ([0, 1, 2] as const).filter((a) => a !== unknownAxis);
    const volume = boxVolume(dims);
    const answer = missingDimension(volume, dims[known[0]], dims[known[1]]);
    if (answer !== dims[unknownAxis]) throw new Error('the missing dimension is not the one the box has');
    const labels = [...known.map((a) => lengthLabel(r, a, dims)), unknownLabel(edgeById(axisGroup(unknownAxis)[0]).name, dims, unknownAxis)];
    const params = { v: volume, a: dims[known[0]], b: dims[known[1]], base: dims[known[0]] * dims[known[1]], n: answer };
    return {
      ...numQuestion({
        id,
        family: 'missingDim',
        difficulty,
        promptKey: kv('ask.missingDim'),
        promptParams: params,
        noteKey: kv('note.notToScale'),
        answer,
        unit: 'cm',
        feedbackKey: kv('fb.missingDim.ok'),
        feedbackParams: params,
        mistakes: [{ value: params.base, key: kv('fb.missingDim.base'), params }],
      }),
      solid: solidOf(dims, r, { labels }),
    };
  },
};

// --- V16-V17: square-based boxes and cubes (whole numbers, no roots) -----------------------------------------------------------------------

const squareCube: Geo4Family = {
  family: 'squareCube',
  skill: 'V16-V17: the side of a square base, or the edge of a cube, from the volume: find the number that multiplies by itself (multiplication facts, no roots)',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const useCube = difficulty === 'advanced' && r() < 0.5;
    if (useCube) {
      const e = int(r, 2, 9);
      const volume = e * e * e;
      if (cubeEdge(volume) !== e) throw new Error('cube edge');
      const params = { v: volume, e };
      return {
        ...numQuestion({
          id,
          family: 'squareCube',
          difficulty,
          promptKey: kv('ask.cubeEdge'),
          promptParams: params,
          noteKey: kv('note.notToScale'),
          answer: e,
          unit: 'cm',
          feedbackKey: kv('fb.cubeEdge'),
          feedbackParams: params,
        }),
        solid: solidOf([e, e, e], r, { labels: [unknownLabel(edgeById(axisGroup(0)[0]).name, [e, e, e], 0)] }),
      };
    }
    const e = int(r, 2, difficulty === 'advanced' ? 9 : 6);
    const h = int(r, 2, difficulty === 'advanced' ? 12 : 8);
    const volume = e * e * h;
    const base = volume / h;
    if (squareSide(base) !== e) throw new Error('square side');
    const dims = [e, e, h] as Vec;
    const params = { v: volume, h, base, e };
    return {
      ...numQuestion({
        id,
        family: 'squareCube',
        difficulty,
        promptKey: kv('ask.squareBase'),
        promptParams: params,
        noteKey: kv('note.notToScale'),
        answer: e,
        unit: 'cm',
        feedbackKey: kv('fb.squareBase.ok'),
        feedbackParams: params,
        mistakes: [{ value: base, key: kv('fb.squareBase.area'), params }].filter((m) => m.value <= 99999),
      }),
      solid: solidOf(dims, r, { labels: [lengthLabel(r, 2, dims), unknownLabel(edgeById(axisGroup(0)[0]).name, dims, 0)] }),
    };
  },
};

// --- V14: surface area versus volume ---------------------------------------------------------------------------------------------------------------

const surfaceVolume: Geo4Family = {
  family: 'surfaceVolume',
  skill: 'V14: surface area (covering, cm²) and volume (filling, cm³) of the same box are different numbers (2 × 3 × 4: 52 and 24)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const fixture = difficulty === 'basic' && r() < 0.34;
    const dims = fixture ? shuffled(r, [2, 3, 4]) as Vec : randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : 8);
    const ask = pick(r, ['volume', 'surface'] as const);
    const volume = boxVolume(dims);
    const surface = surfaceArea(dims);
    const params = { dims: dimsText(dims), v: volume, s: surface };
    return {
      ...numQuestion({
        id,
        family: 'surfaceVolume',
        difficulty,
        promptKey: kv(`ask.contrast.${ask}`),
        promptParams: { dims: dimsText(dims) },
        noteKey: kv('note.notToScale'),
        answer: ask === 'volume' ? volume : surface,
        unit: ask === 'volume' ? 'cm3' : 'cm2',
        feedbackKey: kv(`fb.contrast.${ask}.ok`),
        feedbackParams: params,
        mistakes: [{ value: ask === 'volume' ? surface : volume, key: kv(`fb.contrast.${ask}.other`), params }],
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
    };
  },
};

// --- V18: enough volume is not enough ------------------------------------------------------------------------------------------------------------

const packFit: Geo4Family = {
  family: 'packFit',
  skill: 'V18: a solid block goes into a box only if it fits; its volume being small enough is necessary but not enough',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const want = pick(r, ['fits', 'tooMuch', 'noFit'] as const);
    for (let tries = 0; tries < 400; tries += 1) {
      const box = randomDims(r, pick(r, ['distinct', 'two'] as const), 3, difficulty === 'basic' ? 5 : 8);
      const longest = Math.max(...box);
      let item: Vec;
      if (want === 'fits') item = sortedDims(box.map((d) => int(r, 1, d))).slice() as Vec;
      else if (want === 'tooMuch') item = [box[0] + int(r, 1, 2), box[1], box[2]];
      else item = [1, int(r, 1, 2), longest + int(r, 1, 2)];
      item = shuffled(r, item) as Vec;
      if (packVerdict(item, box) !== want) continue;
      const params = { box: dimsText(box), item: dimsText(item), vb: boxVolume(box), vi: boxVolume(item), longest, long: Math.max(...item) };
      return {
        ...choiceQuestion({
          id,
          family: 'packFit',
          difficulty,
          promptKey: kv('ask.packFit'),
          promptParams: { box: dimsText(box), item: dimsText(item) },
          noteKey: kv('note.parallel'),
          options: shuffled(r, ['fits', 'tooMuch', 'noFit']).map((o) => ({ id: o, labelKey: kv(`opt.pack.${o}`) })),
          correctId: want,
          columns: 1,
          answerText: want,
          explain: () => ({ messageKey: kv(`fb.pack.${want}`), messageParams: params }),
        }),
        solid: solidOf(box, r, { labels: labelsOf(r, box) }),
      };
    }
    throw new Error('no packing question');
  },
};

// --- V19: what is left ---------------------------------------------------------------------------------------------------------------------------------

const remainingCapacity: Geo4Family = {
  family: 'remainingCapacity',
  skill: 'V19: a tank holds a capacity and already has some water in it: how much more fits? (water takes the shape of the tank)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 8 : 12);
    const capacity = boxVolume(dims);
    // the water is a whole number of cubic centimetres between a fifth and four fifths of the tank
    const water = int(r, Math.ceil(capacity / 5), Math.floor((capacity * 4) / 5));
    const left = capacity - water;
    const params = { dims: dimsText(dims), cap: capacity, w: water, n: left };
    return {
      ...numQuestion({
        id,
        family: 'remainingCapacity',
        difficulty,
        promptKey: kv('ask.remaining'),
        promptParams: params,
        noteKey: kv('note.notToScale'),
        answer: left,
        unit: 'cm3',
        feedbackKey: kv('fb.remaining.ok'),
        feedbackParams: params,
        mistakes: [{ value: water, key: kv('fb.remaining.water'), params }],
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims), mode: 'transparent', water: { fraction: water / capacity } }),
    };
  },
};

// --- V20: identical cubes that fill a box ------------------------------------------------------------------------------------------------------------

const cubesFill: Geo4Family = {
  family: 'cubesFill',
  skill: 'V20: identical cubes fill a box exactly only when the cube edge divides every dimension; their count and the volume or edge of each follow',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const e = pick(r, [2, 3, 4, 5]);
    const mult = randomDims(r, pick(r, ['distinct', 'two'] as const), 1, difficulty === 'advanced' ? 4 : 3);
    const box = mult.map((m) => m * e) as Vec;
    const count = tilingCount(box, e)!;
    if (count !== mult[0] * mult[1] * mult[2]) throw new Error('tiling count');
    const ask = difficulty === 'advanced' ? pick(r, ['count', 'edge'] as const) : 'count';
    if (ask === 'count') {
      const params = { box: dimsText(box), e, n: count, per: box.map((d) => d / e).join(' × ') };
      return {
        ...numQuestion({
          id,
          family: 'cubesFill',
          difficulty,
          promptKey: kv('ask.fill.count'),
          promptParams: { box: dimsText(box), e },
          noteKey: kv('note.notToScale'),
          answer: count,
          feedbackKey: kv('fb.fill.count'),
          feedbackParams: params,
        }),
        solid: solidOf(box, r, { labels: labelsOf(r, box) }),
      };
    }
    // the edge of each cube from the count: the only edge whose tiling has exactly `count` cubes
    const edges = tilingEdges(box).filter((x) => tilingCount(box, x) === count);
    if (edges.length !== 1 || edges[0] !== e) throw new Error('the edge is not unique');
    const params = { box: dimsText(box), c: count, v: boxVolume(box), each: e * e * e, e };
    return {
      ...numQuestion({
        id,
        family: 'cubesFill',
        difficulty,
        promptKey: kv('ask.fill.edge'),
        promptParams: { box: dimsText(box), c: count },
        noteKey: kv('note.notToScale'),
        answer: e,
        unit: 'cm',
        feedbackKey: kv('fb.fill.edge'),
        feedbackParams: params,
      }),
      solid: solidOf(box, r, { labels: labelsOf(r, box) }),
    };
  },
};

// --- V21-V22: doubling the dimensions ---------------------------------------------------------------------------------------------------------------------

type Doubled = { factors: Vec; k: number };
function doubling(r: Rand, k: 1 | 2 | 3): Doubled {
  const axes = shuffled(r, [0, 1, 2]).slice(0, k);
  const factors: Vec = [1, 1, 1];
  for (const a of axes) factors[a] = 2;
  return { factors, k };
}
const EDGE_WORDS = ['l', 'w', 'h'] as const;

const doubleFactor: Geo4Family = {
  family: 'doubleFactor',
  skill: 'V21-V22: doubling one edge doubles the volume (×2), two edges make it ×4, all three ×8',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const k = pick(r, difficulty === 'basic' ? ([1, 3] as const) : ([1, 2, 3] as const));
    const { factors } = doubling(r, k);
    const dims = randomDims(r, 'distinct', 2, 5);
    const bigger = scaleBox(dims, factors);
    const times = volumeFactor(factors);
    if (boxVolume(bigger) !== boxVolume(dims) * times) throw new Error('scaling');
    const params = { dims: dimsText(dims), big: dimsText(bigger), v: boxVolume(dims), w: boxVolume(bigger), t: times };
    return choiceQuestion({
      id,
      family: 'doubleFactor',
      difficulty,
      promptKey: kv(`ask.double.${k}`),
      options: [2, 4, 6, 8].map((n) => ({ id: String(n), label: `× ${n}` })),
      correctId: String(times),
      columns: 2,
      answerText: `× ${times}`,
      explain: () => ({ messageKey: kv(`fb.double.${k}`), messageParams: params }),
    });
  },
};

const doubleVolume: Geo4Family = {
  family: 'doubleVolume',
  skill: 'V21-V22: predict the volume of the box after some of its edges are doubled, then check against the new dimensions',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const k = pick(r, [1, 2, 3] as const);
    const { factors } = doubling(r, k);
    const dims = randomDims(r, 'distinct', 2, difficulty === 'advanced' ? 6 : 4);
    const bigger = scaleBox(dims, factors);
    const answer = boxVolume(bigger);
    const names = ([0, 1, 2] as const).filter((a) => factors[a] === 2).map((a) => `i18n:geometry4.volume.edge.${EDGE_WORDS[a]}`);
    const params = { dims: dimsText(dims), big: dimsText(bigger), v: boxVolume(dims), t: volumeFactor(factors), n: answer };
    const naive = boxVolume(dims) * 2;
    return {
      ...numQuestion({
        id,
        family: 'doubleVolume',
        difficulty,
        promptKey: kv(`ask.doubleVolume.${k}`),
        promptParams: { dims: dimsText(dims), a: names[0], b: names[1] ?? names[0] },
        noteKey: kv('note.notToScale'),
        answer,
        unit: 'cm3',
        feedbackKey: kv('fb.doubleVolume.ok'),
        feedbackParams: params,
        mistakes: k > 1 ? [{ value: naive, key: kv('fb.doubleVolume.twice'), params }] : [],
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
    };
  },
};

// --- V23: the doubled model -----------------------------------------------------------------------------------------------------------------------------------

const scaledModel: Geo4Family = {
  family: 'scaledModel',
  skill: 'V23: a model with every edge doubled needs 8 times as many unit cubes (the picture is not to scale; use the numbers)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = difficulty === 'basic' ? randomDims(r, pick(r, ['cube', 'two'] as const), 1, 2) : randomDims(r, pick(r, ['distinct', 'cube', 'two'] as const), 1, 3);
    const cells = boxCells(dims);
    const small = countVoxels(cells);
    const big = scaleBox(dims, [2, 2, 2]);
    const answer = boxVolume(big);
    if (answer !== small * 8) throw new Error('doubling every edge is x8');
    const plan = Array.from({ length: dims[1] }, () => Array(dims[0]).fill(dims[2]));
    const params = { small, big: dimsText(big), n: answer, dims: dimsText(dims) };
    return {
      ...numQuestion({
        id,
        family: 'scaledModel',
        difficulty,
        promptKey: kv('ask.model'),
        promptParams: { small, dims: dimsText(dims) },
        noteKey: kv('note.modelScale'),
        answer,
        feedbackKey: kv('fb.model.ok'),
        feedbackParams: params,
        mistakes: [{ value: small * 2, key: kv('fb.model.twice'), params }],
      }),
      voxels: { cells, view: stackView(r), plan },
    };
  },
};

// --- V01-V04: build a solid of unit cubes ------------------------------------------------------------------------------------------------------------

const buildSolid: Geo4Family = {
  family: 'buildSolid',
  skill: 'V01-V04: build a solid out of exactly N unit cubes (a cuboid, or not a cuboid, or with a stated tallest column); every solid that matches is right',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'plan',
  make: ({ random: r, difficulty, id }) => {
    const cols = 3;
    const rows = difficulty === 'basic' ? 2 : 3;
    const maxHeight = difficulty === 'basic' ? 3 : 4;
    const variant = pick(r, difficulty === 'basic' ? (['cuboid', 'notCuboid'] as const) : (['cuboid', 'notCuboid', 'tallest'] as const));
    let solution: number[][];
    let want: number;
    let tall = 0;
    if (variant === 'cuboid') {
      for (;;) {
        const dims: Vec = [int(r, 1, cols), int(r, 1, rows), int(r, 1, maxHeight)];
        want = boxVolume(dims);
        if (want < 4) continue;
        solution = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => (x < dims[0] && y < dims[1] ? dims[2] : 0)));
        break;
      }
    } else {
      for (;;) {
        const plan = randomPlan(r, cols, rows, maxHeight).map((row) => row.map((h) => (r() < 0.25 ? 0 : h)));
        const cells = planVoxels(plan);
        want = countVoxels(cells);
        tall = Math.max(...plan.flat());
        if (want >= 5 && want <= 14 && (variant === 'tallest' || !isCuboidSolid(cells))) {
          solution = plan;
          break;
        }
      }
    }
    const params = { n: want, h: tall };
    const judge = (plan: number[][]) => {
      const cells = planVoxels(plan);
      const total = countVoxels(cells);
      if (total !== want) return { correct: false, messageKey: kv('fb.build.count'), messageParams: { ...params, got: total } };
      if (variant === 'cuboid' && !isCuboidSolid(cells)) return { correct: false, messageKey: kv('fb.build.notCuboid'), messageParams: params };
      if (variant === 'notCuboid' && isCuboidSolid(cells)) return { correct: false, messageKey: kv('fb.build.isCuboid'), messageParams: params };
      const highest = Math.max(...plan.flat());
      if (variant === 'tallest' && highest !== tall) return { correct: false, messageKey: kv('fb.build.tall'), messageParams: { ...params, got: highest } };
      return { correct: true, messageKey: kv('fb.build.ok'), messageParams: params };
    };
    return planQuestion(
      {
        id,
        family: 'buildSolid',
        difficulty,
        promptKey: kv(`ask.build.${variant}`),
        promptParams: params,
        noteKey: kv('note.buildRule'),
        cols,
        rows,
        maxHeight,
        solution: encodePlan(solution),
        judge,
        invalid: { messageKey: kv('fb.build.invalid') },
        answerText: String(want),
      },
      (value) => decodePlan(value, cols, rows, maxHeight),
    );
  },
};

export const VOLUME_FAMILIES: Geo4Family[] = [
  countCubes,
  buildSolid,
  layersBox,
  isCuboid,
  compareVolumes,
  cubicCm,
  sameVolume,
  openNetCapacity,
  capacityInside,
  boxVolumeFamily,
  buildBox,
  missingDim,
  squareCube,
  surfaceVolume,
  packFit,
  remainingCapacity,
  cubesFill,
  doubleFactor,
  doubleVolume,
  scaledModel,
];

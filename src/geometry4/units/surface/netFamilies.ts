/**
 * Nets of cubes and cuboids (G4G-07, N01-N09): which arrangements of six squares fold into a cube and why the others
 * do not, coloured cubes (opposite faces, the colour on the right, mirror images are not turns), nets of rectangular
 * boxes with exact dimensions, the same box from different nets, the dimensions from a net, completing partial nets
 * (every completion that folds is accepted) and the five-panel open box.
 * Every verdict is the shared net engine (`src/geometry/solids/net.ts`: rolling validator, real 3D fold, 24 rotations);
 * a generator only chooses a layout, dimensions and colours.
 */
import { NET_COLORS, NET_COLOR_SYMBOL, decodeIds, encodeIds, setMarks, type ChoiceOption, type Evaluation, type Geo4Family, type Geo4Question, type NetColor, type NetSpec } from '../../question';
import { choiceQuestion } from '../polygons/common';
import { countQuestion, YES_NO } from '../area/common';
import {
  CUBE_NETS,
  NOT_CUBE_NETS,
  boxNets,
  boxOfNet,
  checkOpenBoxNet,
  completionFolds,
  coloringOfNet,
  cornersOfCube,
  diagnoseNet,
  faceOpposite,
  foldedFaces,
  hasBlock,
  mirrorColoring,
  netArea,
  netConnected,
  oppositeColor,
  overlappingPair,
  PERMS,
  rectsOfCells,
  rightColorsFor,
  sameDims,
  showsCorner,
  slotCandidates,
  slotId,
  surfaceArea,
  touchSide,
  transformCells,
  transformNet,
  unfoldOver,
  type Cell,
  type Coloring,
  type NetRect,
  type Vec,
} from '../../../geometry/solids';
import { dimsText, int, kn, multiQuestion, pick, shuffled, type Feedback, type Rand } from './common';
import { randomDims } from '../cuboids/common';

const colorKey = (c: string): string => `i18n:solids.net.color.${c}`;
const colorOption = (c: NetColor): ChoiceOption => ({ id: c, label: NET_COLOR_SYMBOL[c], labelKey: `solids.net.color.${c}` });
const hexRects = (r: Rand, cells: Cell[]): NetRect[] => rectsOfCells(transformCells(cells, int(r, 0, 7)));

/** Another picture of the same net: turned and flipped on the grid (it folds, or fails to fold, exactly as before). */
const redraw = (r: Rand, rects: NetRect[]): NetRect[] => transformNet(rects, int(r, 0, 3), r() < 0.5);

// --- N01-N03: cube nets ----------------------------------------------------------------------------------------------------------------

type Reason = 'twoSame' | 'block';
/** Why a six-square arrangement does not fold, from the validator: an inconsistent cycle (four squares round a point) or two squares on one face. */
function failureReason(rects: NetRect[]): Reason | null {
  const d = diagnoseNet(rects, [1, 1, 1]);
  if (d.ok) return null;
  return d.fault === 'conflict' ? 'block' : 'twoSame';
}

const cubeNetYesNo: Geo4Family = {
  family: 'cubeNetYesNo',
  skill: 'N01-N02: does this arrangement of six squares fold into a cube? (predict first; the fold is shown after the answer)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const folds = r() < 0.5;
    const cells = pick(r, folds ? CUBE_NETS : NOT_CUBE_NETS);
    const rects = hexRects(r, cells);
    const diagnosis = diagnoseNet(rects, [1, 1, 1]);
    if (diagnosis.ok !== folds) throw new Error('the validator disagrees with the cube-net list');
    const reason = failureReason(rects);
    const q = choiceQuestion({
      id,
      family: 'cubeNetYesNo',
      difficulty,
      promptKey: kn('ask.cubeYesNo'),
      options: YES_NO,
      correctId: folds ? 'yes' : 'no',
      columns: 2,
      answerText: folds ? 'yes' : 'no',
      explain: () => ({ messageKey: folds ? kn('fb.cubeNet.yes') : kn(`fb.cubeNet.no.${reason}`) }),
    });
    return { ...q, net: { rects }, foldReveal: folds ? { rects } : undefined };
  },
};

const cubeNetPick: Geo4Family = {
  family: 'cubeNetPick',
  skill: 'N02: select every arrangement that folds into a cube (there are exactly eleven patterns)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const n = difficulty === 'advanced' ? 6 : 4;
    const good = int(r, 1, n - 2);
    const picks = shuffled(r, [...shuffled(r, CUBE_NETS).slice(0, good), ...shuffled(r, NOT_CUBE_NETS).slice(0, n - good)]);
    const nets = picks.map((cells) => hexRects(r, cells));
    const options: ChoiceOption[] = nets.map((rects, i) => ({ id: String.fromCharCode(65 + i), label: String.fromCharCode(65 + i), net: { rects } }));
    const correct = options.filter((_, i) => diagnoseNet(nets[i], [1, 1, 1]).ok).map((o) => o.id);
    return multiQuestion({
      id,
      family: 'cubeNetPick',
      difficulty,
      promptKey: kn('ask.cubePick'),
      options,
      correct,
      columns: 2,
      explain: () => ({ messageKey: kn('fb.cubePick'), messageParams: { n: correct.length, list: correct.join(', ') } }),
      answerText: correct.join(', '),
    });
  },
};

const netWhyNot: Geo4Family = {
  family: 'netWhyNot',
  skill: 'N03: connected squares can still fail to fold: why? (two squares land on the same face, or four meet round one point)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const cells = pick(r, NOT_CUBE_NETS);
    const rects = hexRects(r, cells);
    const reason = failureReason(rects)!;
    if ((reason === 'block') !== hasBlock(cells)) throw new Error('a block of four squares and a cycle that cannot fold must agree');
    const ids = shuffled(r, [reason, 'notSix', 'sizes', 'folds']);
    const q = choiceQuestion({
      id,
      family: 'netWhyNot',
      difficulty,
      promptKey: kn('ask.whyNot'),
      options: ids.map((x) => ({ id: x, labelKey: kn(`opt.why.${x}`) })),
      correctId: reason,
      columns: 1,
      answerText: reason,
      explain: (picked) => ({ messageKey: kn(picked === 'folds' ? 'fb.why.folds' : `fb.cubeNet.no.${reason}`) }),
    });
    return { ...q, net: { rects } };
  },
};

// --- N04-N05: coloured cubes -----------------------------------------------------------------------------------------------------------------

/** Colours of the panels so that the folded cube has the colouring `coloring` (seen from outside). */
function paint(rects: NetRect[], coloring: Coloring): NetColor[] {
  const faces = foldedFaces(rects);
  if (!faces) throw new Error('not a cube net');
  return faces.map((f) => coloring[f] as NetColor);
}

const sixColors = (r: Rand): Coloring => {
  const c = shuffled(r, NET_COLORS);
  return { 'x+': c[0], 'x-': c[1], 'y+': c[2], 'y-': c[3], 'z+': c[4], 'z-': c[5] };
};

const colorOpposite: Geo4Family = {
  family: 'colorOpposite',
  skill: 'N04: fold a coloured net in the mind: which colour is opposite a given colour?',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const rects = hexRects(r, pick(r, CUBE_NETS));
    const coloring = sixColors(r);
    const colors = paint(rects, coloring);
    const target = pick(r, colors);
    const answer = oppositeColor(coloring, target) as NetColor;
    const q = choiceQuestion({
      id,
      family: 'colorOpposite',
      difficulty,
      promptKey: kn('ask.colorOpposite'),
      promptParams: { c: colorKey(target) },
      options: NET_COLORS.filter((c) => c !== target).map(colorOption),
      correctId: answer,
      columns: 3,
      answerText: answer,
      explain: () => ({ messageKey: kn('fb.colorOpposite'), messageParams: { c: colorKey(target), o: colorKey(answer) } }),
    });
    return { ...q, net: { rects, colors }, foldReveal: { rects, colors } };
  },
};

const colorPairs: Geo4Family = {
  family: 'colorPairs',
  skill: 'N04-N05: opposite faces share a colour; which colour is the face marked ? (the opposite face tells)',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const rects = hexRects(r, pick(r, CUBE_NETS));
    const axis = shuffled(r, NET_COLORS).slice(0, 3) as NetColor[];
    const faces = foldedFaces(rects)!;
    const colors = faces.map((f) => axis['xyz'.indexOf(f[0])]);
    const hidden = int(r, 0, 5);
    const oppositePanel = faces.indexOf(faceOpposite(faces[hidden]));
    const answer = colors[oppositePanel];
    if (colors[hidden] !== answer) throw new Error('opposite faces must share a colour');
    const shown: (NetColor | null)[] = colors.map((c, i) => (i === hidden ? null : c));
    const q = choiceQuestion({
      id,
      family: 'colorPairs',
      difficulty,
      promptKey: kn('ask.colorPairs'),
      options: shuffled(r, axis).map(colorOption),
      correctId: answer,
      columns: 3,
      answerText: answer,
      explain: () => ({ messageKey: kn('fb.colorPairs'), messageParams: { c: colorKey(answer) } }),
    });
    return { ...q, net: { rects, colors: shown, unknown: hidden }, foldReveal: { rects, colors } };
  },
};

const colorCorner: Geo4Family = {
  family: 'colorCorner',
  skill: 'N04-N05: with the top and the front fixed, which colour is on the right? Every way of turning the cube is allowed; a mirror image is not a turn',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const rects = hexRects(r, pick(r, CUBE_NETS));
    const coloring = sixColors(r);
    const colors = paint(rects, coloring);
    const view = cornersOfCube(coloring)[int(r, 0, 23)];
    const fits = rightColorsFor(coloring, view.top, view.front);
    if (fits.length !== 1 || fits[0] !== view.right) throw new Error('one colour fits on the right');
    const mirrorOf = oppositeColor(coloring, view.right);
    const answer = view.right as NetColor;
    const q = choiceQuestion({
      id,
      family: 'colorCorner',
      difficulty,
      promptKey: kn('ask.colorCorner'),
      promptParams: { top: colorKey(view.top), front: colorKey(view.front) },
      options: NET_COLORS.filter((c) => c !== view.top && c !== view.front).map(colorOption),
      correctId: answer,
      columns: 2,
      answerText: answer,
      explain: (picked) => ({
        messageKey: kn(picked === mirrorOf ? 'fb.colorCorner.mirror' : picked && picked === oppositeColor(coloring, view.top) ? 'fb.colorCorner.bottom' : 'fb.colorCorner.ok'),
        messageParams: { top: colorKey(view.top), front: colorKey(view.front), right: colorKey(answer), left: colorKey(mirrorOf) },
      }),
    });
    return { ...q, net: { rects, colors }, corner: { top: view.top as NetColor, front: view.front as NetColor, right: null }, foldReveal: { rects, colors } };
  },
};

const colorWhichNet: Geo4Family = {
  family: 'colorWhichNet',
  skill: 'N05: which coloured net folds into the cube shown? Check every way of turning it; the mirror-image colouring is a different cube',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const base = sixColors(r);
      const corner = cornersOfCube(base)[int(r, 0, 23)];
      const swapped = (() => {
        const out = { ...base };
        const [a, b] = pick(r, [['x+', 'y+'], ['x+', 'z+'], ['y-', 'z+'], ['x-', 'y-']]);
        [out[a], out[b]] = [out[b], out[a]];
        return out;
      })();
      const patterns = shuffled(r, CUBE_NETS).slice(0, 3);
      const colorings = shuffled(r, [base, mirrorColoring(base), swapped]);
      const options = patterns.map((cells, i) => {
        const rects = hexRects(r, cells);
        return { rects, colors: paint(rects, colorings[i]), coloring: colorings[i] };
      });
      const right = options.flatMap((o, i) => (showsCorner(coloringOfNet(o.rects, o.colors)!, corner) ? [i] : []));
      if (right.length !== 1) continue;
      const q = choiceQuestion({
        id,
        family: 'colorWhichNet',
        difficulty,
        promptKey: kn('ask.colorWhich'),
        options: options.map((o, i) => ({ id: String.fromCharCode(65 + i), label: String.fromCharCode(65 + i), net: { rects: o.rects, colors: o.colors } })),
        correctId: String.fromCharCode(65 + right[0]),
        columns: 3,
        answerText: String.fromCharCode(65 + right[0]),
        explain: () => ({ messageKey: kn('fb.colorWhich') }),
      });
      return { ...q, corner: { top: corner.top as NetColor, front: corner.front as NetColor, right: corner.right as NetColor }, foldReveal: { rects: options[right[0]].rects, colors: options[right[0]].colors } };
    }
    throw new Error('no coloured nets with exactly one match');
  },
};

// --- N06-N09: nets of boxes ------------------------------------------------------------------------------------------------------------------------

const DIMS_HI = { basic: 4, intermediate: 5, advanced: 6 } as const;

const boxDims = (r: Rand, difficulty: 'basic' | 'intermediate' | 'advanced', kind: 'distinct' | 'two' = 'distinct'): Vec => randomDims(r, kind, 1, DIMS_HI[difficulty]);
const validNet = (r: Rand, dims: Vec): NetRect[] => redraw(r, pick(r, boxNets(dims)));

/** A net that does NOT fold into `dims`, in one of three ways: a panel of the wrong size, the net of another box, or a layout that cannot fold. */
function brokenNet(r: Rand, dims: Vec): { rects: NetRect[]; kind: 'mismatch' | 'otherBox' | 'layout' } {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const kind = pick(r, ['mismatch', 'otherBox', 'layout'] as const);
    let rects: NetRect[] | null = null;
    if (kind === 'mismatch') {
      const base = validNet(r, dims);
      const i = int(r, 0, 5);
      const axis = r() < 0.5 ? 'w' : 'h';
      const delta = pick(r, [1, -1]);
      const next = base.map((x, j) => (j === i ? { ...x, [axis]: x[axis] + delta } : x));
      if (next[i][axis] >= 1 && !overlappingPair(next) && netConnected(next)) rects = next;
    } else if (kind === 'otherBox') {
      const other = [...dims] as Vec;
      other[int(r, 0, 2)] += pick(r, [1, -1]);
      if (other.every((d) => d >= 1) && !sameDims(other, dims)) rects = validNet(r, other);
    } else {
      const cells = transformCells(pick(r, NOT_CUBE_NETS), int(r, 0, 7));
      rects = unfoldOver(cells, dims, int(r, 0, 5), pick(r, PERMS));
    }
    if (rects && !overlappingPair(rects) && netConnected(rects) && !diagnoseNet(rects, dims).ok) return { rects, kind };
  }
  throw new Error('could not break a net');
}

const gridNet = (rects: NetRect[]): NetSpec => ({ rects, grid: true });

const cuboidNetYesNo: Geo4Family = {
  family: 'cuboidNetYesNo',
  skill: 'N06: does this net fold into the box with these dimensions? (panels of the right area are not enough: the sides must match)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = boxDims(r, difficulty, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct');
    const folds = r() < 0.5;
    const broken = folds ? null : brokenNet(r, dims);
    const rects = folds ? validNet(r, dims) : broken!.rects;
    if (diagnoseNet(rects, dims).ok !== folds) throw new Error('the validator disagrees');
    const q = choiceQuestion({
      id,
      family: 'cuboidNetYesNo',
      difficulty,
      promptKey: kn('ask.boxYesNo'),
      promptParams: { dims: dimsText(dims) },
      options: YES_NO,
      correctId: folds ? 'yes' : 'no',
      columns: 2,
      answerText: folds ? 'yes' : 'no',
      explain: () => ({ messageKey: kn(folds ? 'fb.boxNet.yes' : `fb.boxNet.no.${broken!.kind}`), messageParams: { dims: dimsText(dims) } }),
    });
    return { ...q, net: gridNet(rects), foldReveal: folds ? { rects } : undefined };
  },
};

const cuboidNetPick: Geo4Family = {
  family: 'cuboidNetPick',
  skill: 'N06: select every net that folds into the box (several different nets can; some have a panel that does not fit)',
  difficulties: ['intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const dims = boxDims(r, difficulty, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct');
    const n = 4;
    const good = int(r, 1, 2);
    const nets: NetRect[][] = [];
    const seen = new Set<string>();
    const add = (rects: NetRect[]) => {
      const key = JSON.stringify(rects.map((x) => [x.x, x.y, x.w, x.h]).sort());
      if (seen.has(key)) return false;
      seen.add(key);
      nets.push(rects);
      return true;
    };
    while (nets.length < good) add(validNet(r, dims));
    let guard = 0;
    while (nets.length < n && guard < 200) {
      guard += 1;
      add(brokenNet(r, dims).rects);
    }
    if (nets.length < n) throw new Error('not enough different nets');
    const order = shuffled(r, nets);
    const options: ChoiceOption[] = order.map((rects, i) => ({ id: String.fromCharCode(65 + i), label: String.fromCharCode(65 + i), net: gridNet(rects) }));
    const correct = options.filter((_, i) => diagnoseNet(order[i], dims).ok).map((o) => o.id);
    return multiQuestion({
      id,
      family: 'cuboidNetPick',
      difficulty,
      promptKey: kn('ask.boxPick'),
      promptParams: { dims: dimsText(dims) },
      options,
      correct,
      columns: 2,
      explain: () => ({ messageKey: kn('fb.boxPick'), messageParams: { dims: dimsText(dims), list: correct.join(', ') } }),
      answerText: correct.join(', '),
    });
  },
};

const sameBox: Geo4Family = {
  family: 'sameBox',
  skill: 'N07: nets of the same box: the dimensions are the same three numbers in any order',
  difficulties: ['intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const dims = boxDims(r, difficulty);
    const reference = validNet(r, dims);
    const refKey = JSON.stringify(reference.map((x) => [x.x, x.y, x.w, x.h]).sort());
    const options: { rects: NetRect[]; same: boolean }[] = [];
    const used = new Set([refKey]);
    const add = (rects: NetRect[], same: boolean) => {
      const key = JSON.stringify(rects.map((x) => [x.x, x.y, x.w, x.h]).sort());
      if (used.has(key)) return;
      used.add(key);
      options.push({ rects, same });
    };
    let guard = 0;
    while (options.length < 4 && guard < 300) {
      guard += 1;
      const wantSame = options.filter((o) => o.same).length < 2 && (r() < 0.5 || options.length >= 2);
      if (wantSame) add(validNet(r, dims), true);
      else {
        const other = [...dims] as Vec;
        other[int(r, 0, 2)] += pick(r, [1, -1]);
        if (other.every((d) => d >= 1 && d <= DIMS_HI[difficulty] + 1) && !sameDims(other, dims)) add(validNet(r, other), false);
      }
    }
    if (options.length < 4 || !options.some((o) => o.same) || options.every((o) => o.same)) throw new Error('need some nets of the same box and some of another');
    const shuffledOptions = shuffled(r, options);
    const labeled: ChoiceOption[] = shuffledOptions.map((o, i) => ({ id: String.fromCharCode(65 + i), label: String.fromCharCode(65 + i), net: gridNet(o.rects) }));
    // the verdict is the box each net folds into, found by the validator, never the flag the generator set
    const refBox = boxOfNet(reference)!;
    const correct = labeled.filter((_, i) => sameDims(boxOfNet(shuffledOptions[i].rects)!, refBox)).map((o) => o.id);
    const q = multiQuestion({
      id,
      family: 'sameBox',
      difficulty,
      promptKey: kn('ask.sameBox'),
      options: labeled,
      correct,
      columns: 2,
      explain: () => ({ messageKey: kn('fb.sameBox'), messageParams: { dims: dimsText(refBox), list: correct.join(', ') } }),
      answerText: correct.join(', '),
    });
    return { ...q, net: { ...gridNet(reference), caption: 'A' }, foldReveal: { rects: reference } };
  },
};

const inferDims: Geo4Family = {
  family: 'inferDims',
  skill: 'N09: read the dimensions of the box off a net on a grid (count the squares along the sides)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = boxDims(r, difficulty, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct');
    const rects = validNet(r, dims);
    const found = boxOfNet(rects)!;
    const wrongs: Vec[] = [];
    let guard = 0;
    while (wrongs.length < 3 && guard < 100) {
      guard += 1;
      const w = [...dims] as Vec;
      w[int(r, 0, 2)] += pick(r, [1, 2, -1]);
      if (w.every((d) => d >= 1) && !sameDims(w, dims) && !wrongs.some((x) => sameDims(x, w))) wrongs.push(w);
    }
    const options = shuffled(r, [found, ...wrongs]).map((d, i) => ({ id: `d${i}`, dims: shuffled(r, d) as Vec }));
    const right = options.find((o) => sameDims(o.dims, found))!;
    const q = choiceQuestion({
      id,
      family: 'inferDims',
      difficulty,
      promptKey: kn('ask.inferDims'),
      options: options.map((o) => ({ id: o.id, label: dimsText(o.dims) })),
      correctId: right.id,
      columns: 2,
      answerText: dimsText(right.dims),
      explain: () => ({ messageKey: kn('fb.inferDims'), messageParams: { dims: dimsText(found) } }),
    });
    return { ...q, net: gridNet(rects), foldReveal: { rects } };
  },
};

const netSurface: Geo4Family = {
  family: 'netSurface',
  skill: 'N09, F04: the net of a box on a grid: the squares of the whole net are the surface area of the box',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = boxDims(r, difficulty, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct');
    const rects = validNet(r, dims);
    const total = netArea(rects);
    if (total !== surfaceArea(boxOfNet(rects)!)) throw new Error('the net must cover exactly the surface');
    const q = countQuestion({
      id,
      family: 'netSurface',
      difficulty,
      promptKey: kn('ask.netSurface'),
      answer: total,
      feedbackKey: kn('fb.netSurface'),
      feedbackParams: { dims: dimsText(boxOfNet(rects)!), n: total },
    });
    return { ...q, net: gridNet(rects), foldReveal: { rects } };
  },
};

// --- N08: complete a partial net -------------------------------------------------------------------------------------------------------------------

interface Taken {
  partial: NetRect[];
  removed: NetRect[];
}

/** Takes `k` panels away so that the rest is one piece and every removed panel is hinged to it. */
function takeAway(r: Rand, full: NetRect[], k: number): Taken | null {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const gone = shuffled(r, [0, 1, 2, 3, 4, 5]).slice(0, k);
    const partial = full.filter((_, i) => !gone.includes(i));
    const removed = gone.map((i) => full[i]);
    if (netConnected(partial) && removed.every((x) => partial.some((p) => touchSide(p, x)))) return { partial, removed };
  }
  return null;
}

function completeQuestion(spec: { id: string; family: string; difficulty: 'basic' | 'intermediate' | 'advanced'; dims: Vec; k: number; r: Rand; grid: boolean; promptKey: string }): Geo4Question {
  const { id, family, difficulty, dims, k, r, grid, promptKey } = spec;
  let taken: Taken | null = null;
  let full: NetRect[] = [];
  while (!taken) {
    full = dims[0] === dims[1] && dims[1] === dims[2] ? redraw(r, rectsOfCells(pick(r, CUBE_NETS))) : validNet(r, dims);
    taken = takeAway(r, full, k);
  }
  const { partial, removed } = taken;
  const slots = slotCandidates(partial, [...new Set(dims)]);
  const known = new Map(slots.map((s) => [s.id, s]));
  const solution = removed.map(slotId);
  if (!solution.every((s) => known.has(s))) throw new Error('every missing panel must be one of the places offered');
  const evaluate = (value: string): Evaluation => {
    const chosen = decodeIds(value).filter((x) => known.has(x));
    if (chosen.length !== k) return { correct: false, messageKey: kn('fb.complete.count'), messageParams: { k } };
    const all = [...partial, ...chosen.map((x) => known.get(x)!.rect)];
    const marks = setMarks(chosen, []);
    if (completionFolds(partial, chosen.map((x) => known.get(x)!.rect), dims)) {
      for (const x of chosen) marks[x] = 'correct';
      return { correct: true, messageKey: kn('fb.complete.ok'), messageParams: { dims: dimsText(dims) }, marks };
    }
    const fault = diagnoseNet(all, dims).fault ?? 'noBox';
    return { correct: false, messageKey: kn(`fb.complete.${fault === 'overlap' ? 'overlap' : fault === 'mismatch' ? 'mismatch' : 'fold'}`), messageParams: { dims: dimsText(dims) }, marks };
  };
  return {
    id,
    family,
    difficulty,
    promptKey,
    promptParams: { k, dims: dimsText(dims) },
    noteKey: kn('note.complete'),
    net: { rects: partial, grid },
    foldReveal: { rects: full },
    response: { type: 'netslots', slots, pick: k },
    evaluate,
    solution: encodeIds(solution),
    answerText: String(k),
  };
}

const completeCube: Geo4Family = {
  family: 'completeCube',
  skill: 'N08: complete the net of a cube: tap where the missing squares go (every completion that folds is accepted)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'netslots',
  make: ({ random: r, difficulty, id }) =>
    completeQuestion({ id, family: 'completeCube', difficulty, dims: [1, 1, 1], k: difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? int(r, 1, 2) : 2 + int(r, 0, 1), r, grid: false, promptKey: kn('ask.completeCube') }),
};

const completeCuboid: Geo4Family = {
  family: 'completeCuboid',
  skill: 'N08-N09: complete the net of a box with correctly sized panels; any placement that folds into the box is accepted',
  difficulties: ['intermediate', 'advanced'],
  response: 'netslots',
  make: ({ random: r, difficulty, id }) =>
    completeQuestion({ id, family: 'completeCuboid', difficulty, dims: boxDims(r, difficulty), k: difficulty === 'intermediate' ? 1 : int(r, 1, 2), r, grid: true, promptKey: kn('ask.completeBox') }),
};

// --- the open box (five panels), for the volume unit -------------------------------------------------------------------------------------------------

const openBoxNet: Geo4Family = {
  family: 'openBoxNet',
  skill: 'N06 (open mode): which five-panel nets fold into a box without a lid? Five panels never make a closed box',
  difficulties: ['intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const dims = difficulty === 'intermediate' && r() < 0.4 ? ([2, 2, 2] as Vec) : boxDims(r, difficulty, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct');
    const leaf = (rects: NetRect[]): NetRect[] | null => {
      for (const i of shuffled(r, [0, 1, 2, 3, 4, 5])) {
        const rest = rects.filter((_, j) => j !== i);
        if (netConnected(rest)) return rest;
      }
      return null;
    };
    const options: { rects: NetRect[]; ok: boolean }[] = [];
    let guard = 0;
    while (options.length < 4 && guard < 3000) {
      guard += 1;
      const goods = options.filter((o) => o.ok).length;
      const bads = options.length - goods;
      // aim for 1-2 nets that fold and the rest that do not, whatever the random sources give
      const wantOk = goods === 0 ? bads >= 2 || r() < 0.5 : bads === 0 ? options.length >= 3 : goods < 2 && r() < 0.5;
      const source = wantOk ? validNet(r, dims) : brokenNet(r, dims).rects;
      const five = leaf(source);
      if (!five || overlappingPair(five)) continue;
      const ok = checkOpenBoxNet(five, dims).ok;
      if (ok !== wantOk && options.length >= 2) continue;
      const key = JSON.stringify(five.map((x) => [x.x, x.y, x.w, x.h]).sort());
      if (options.some((o) => JSON.stringify(o.rects.map((x) => [x.x, x.y, x.w, x.h]).sort()) === key)) continue;
      options.push({ rects: five, ok });
    }
    if (options.length < 4 || !options.some((o) => o.ok) || options.every((o) => o.ok)) throw new Error('need open-box nets and others');
    const mixed = shuffled(r, options);
    const labeled: ChoiceOption[] = mixed.map((o, i) => ({ id: String.fromCharCode(65 + i), label: String.fromCharCode(65 + i), net: gridNet(o.rects) }));
    const correct = labeled.filter((_, i) => checkOpenBoxNet(mixed[i].rects, dims).ok).map((o) => o.id);
    return multiQuestion({
      id,
      family: 'openBoxNet',
      difficulty,
      promptKey: kn('ask.openBox'),
      promptParams: { dims: dimsText(dims) },
      options: labeled,
      correct,
      columns: 2,
      explain: (): Feedback => ({ messageKey: kn('fb.openBox'), messageParams: { dims: dimsText(dims), list: correct.join(', ') } }),
      answerText: correct.join(', '),
    });
  },
};

export const NET_FAMILIES: Geo4Family[] = [
  cubeNetYesNo,
  cubeNetPick,
  netWhyNot,
  colorOpposite,
  colorPairs,
  colorCorner,
  colorWhichNet,
  cuboidNetYesNo,
  cuboidNetPick,
  sameBox,
  inferDims,
  netSurface,
  completeCube,
  completeCuboid,
  openBoxNet,
];

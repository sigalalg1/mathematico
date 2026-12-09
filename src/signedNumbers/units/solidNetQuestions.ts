/**
 * G7A-12 (V2), nets of a cube and of a cuboid. A net is a list of rectangles;
 * whether it folds into the stated box is decided by rolling the box over it
 * (`checkBoxNet`), and every verdict is cross-checked against a real 3D fold
 * (`foldNet3D`) before a question is shown. The eleven cube nets are found by
 * trying all 35 hexominoes, not listed by hand.
 */
import { rat } from '../rational';
import type { SignedDifficulty, SignedQuestion } from '../question';
import {
  CUBE_NETS,
  NOT_CUBE_NETS,
  PERMS,
  checkBoxNet,
  faceOpposite,
  foldNet3D,
  gluePairs,
  hasBlock,
  isCubeNetCells,
  netSolid,
  rectsOfCells,
  sideLength,
  surfaceOf,
  transformCells,
  unfoldOver,
  type Cell,
  type NetRect,
  type Vec,
} from '../solids/solidModel';
import { defineAlgUnit } from './algKit';
import { multiOf } from './planeKit';
import {
  K,
  T,
  answer,
  chance,
  choiceOf,
  distinctDims,
  makeFor,
  netOf,
  netsFigure,
  num,
  pick,
  ri,
  shuffle,
  sound,
  traps,
  unitsOf,
  yesNo,
  type Ctx,
  type Option,
} from './solidKit';

const make = makeFor('cbNet');
const Q = (name: string): string => K(`net.q.${name}`);
const X = (name: string): string => K(`net.x.${name}`);

export const NET_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['cubeNetYesNo', 'oppositeInNet', 'netToBox'],
  intermediate: ['cuboidNetValid', 'missingFace', 'edgeGlue', 'whichFoldsCube'],
  advanced: ['cuboidNetPick', 'dice', 'invalidWhy', 'netToSurface', 'missingFace', 'cuboidNetValid'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const NET_SKILLS: Record<string, string> = {
  cubeNetYesNo: 'Does a pattern of six squares fold into a cube',
  oppositeInNet: 'The face opposite a given face in a cube net',
  netToBox: 'Is it a net of a cube, of a cuboid that is not a cube, or of neither',
  cuboidNetValid: 'Does a net fold into a cuboid of the stated size (sizes, position and overlap all matter)',
  missingFace: 'Where can the sixth square go to complete a cube net (every valid place accepted)',
  edgeGlue: 'Which sides of a net are glued together: the length of a side from the one it meets',
  whichFoldsCube: 'Which of several patterns is a net of a cube',
  cuboidNetPick: 'Which net folds into a cuboid of the stated size',
  dice: 'Numbers on a net of a die when opposite faces add to 7',
  invalidWhy: 'Why a pattern of six squares is not a net of a cube',
  netToSurface: 'The area of a net of a cuboid is its surface area',
};

const randomCells = (random: () => number, pool: Cell[][]): Cell[] => transformCells(pick(random, pool), ri(random, 0, 7));

/** The verdict of rolling, checked against a real fold. */
function folds(rects: NetRect[], dims: Vec): boolean {
  const rolled = checkBoxNet(rects, dims).ok;
  const real = foldNet3D(rects);
  const sorted = [...dims].sort((a, b) => a - b).join();
  if (rolled !== (real.ok && real.dims!.join() === sorted)) throw new Error('the two fold checks disagree');
  return rolled;
}

// --- basic -----------------------------------------------------------------------------------------------------------------

function cubeNetYesNo(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const isNet = chance(random);
    const cells = randomCells(random, isNet ? CUBE_NETS : NOT_CUBE_NETS);
    const rects = rectsOfCells(cells);
    const verdict = folds(rects, [1, 1, 1]);
    if (verdict !== isNet || isCubeNetCells(cells) !== verdict) throw new Error('verdict disagrees with the pool');
    const picked = yesNo(verdict, { yes: T(hasBlock(cells) ? 'netBlock' : 'netOverlap'), no: T('netFoldsFine') });
    return make(ctx, 'cubeNetYesNo', {
      promptKey: Q('cubeYesNo'),
      solid: netsFigure([netOf(rects)], 'net'),
      response: picked.response,
      explanationKey: X(verdict ? 'cubeYes' : hasBlock(cells) ? 'cubeNoBlock' : 'cubeNoOverlap'),
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function oppositeInNet(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const cells = randomCells(random, CUBE_NETS);
    const rects = rectsOfCells(cells);
    const { faces } = checkBoxNet(rects, [1, 1, 1]);
    if (!faces) throw new Error('cube net does not fold');
    const names = shuffle(LETTERS, random);
    const target = ri(random, 0, 5);
    const oppositeIndex = faces.indexOf(faceOpposite(faces[target]));
    const others = [0, 1, 2, 3, 4, 5].filter((i) => i !== target && i !== oppositeIndex);
    const options: Option[] = [oppositeIndex, ...shuffle(others, random).slice(0, 3)].map((i) => ({ id: names[i], right: i === oppositeIndex, why: i === oppositeIndex ? undefined : T('adjacentNotOpposite') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'oppositeInNet', {
      promptKey: Q('opposite'),
      promptValues: { face: names[target] },
      solid: netsFigure([netOf(rects, { faceText: Object.fromEntries(names.map((name, i) => [i, name])), shaded: [target] })], 'net'),
      response: picked.response,
      explanationKey: X('opposite'),
      explanationValues: { face: names[target], opposite: names[oppositeIndex] },
      traps: picked.traps,
      answerText: names[oppositeIndex],
    });
  });
}

function netToBox(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['cube', 'cuboid', 'neither'] as const);
    let rects: NetRect[] | null;
    if (kind === 'cube') {
      rects = unfoldOver(randomCells(random, CUBE_NETS), [2, 2, 2], ri(random, 0, 5), PERMS[0]);
    } else if (kind === 'cuboid') {
      rects = unfoldOver(randomCells(random, CUBE_NETS), distinctDims(random, 1, 4), ri(random, 0, 5), pick(random, PERMS));
    } else {
      rects = unfoldOver(randomCells(random, NOT_CUBE_NETS), chance(random) ? [2, 2, 2] : distinctDims(random, 1, 4), ri(random, 0, 5), pick(random, PERMS));
    }
    if (!rects) throw new Error('no unfolding');
    const truth = netSolid(rects)?.kind ?? 'neither';
    if (truth !== kind) throw new Error('kind mismatch');
    const options: Option[] = (['cube', 'cuboid', 'neither'] as const).map((id) => ({
      id,
      labelKey: K(`net.kind.${id}`),
      right: id === kind,
      why: id === kind ? undefined : T(kind === 'neither' ? 'netDoesNotFold' : id === 'neither' ? 'netFoldsFine' : kind === 'cuboid' ? 'netNotAllSquares' : 'netAllSquares'),
    }));
    const picked = choiceOf(options, random);
    return make(ctx, 'netToBox', {
      promptKey: Q('toBox'),
      solid: netsFigure([netOf(rects, { grid: true })], 'netGrid'),
      response: picked.response,
      explanationKey: X(`toBox.${kind}`),
      traps: picked.traps,
      answerText: kind,
    });
  });
}

// --- intermediate -----------------------------------------------------------------------------------------------------------

type Variant = 'valid' | 'wrongSize' | 'shifted' | 'notNet';

function cuboidNetValid(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 1, ctx.difficulty === 'advanced' ? 5 : 4);
    const variant = pick(random, ['valid', 'valid', 'wrongSize', 'shifted', 'notNet'] as Variant[]);
    const root = ri(random, 0, 5);
    const perm = pick(random, PERMS);
    let rects: NetRect[] | null;
    if (variant === 'notNet') {
      rects = unfoldOver(randomCells(random, NOT_CUBE_NETS), dims, root, perm);
    } else if (variant === 'wrongSize') {
      const other: Vec = [...dims] as Vec;
      const k = ri(random, 0, 2);
      other[k] = other[k] > 1 ? other[k] - 1 : other[k] + 1;
      if (new Set(other).size < 3) throw new Error('keep the other box distinct');
      rects = unfoldOver(randomCells(random, CUBE_NETS), other, root, perm);
    } else {
      rects = unfoldOver(randomCells(random, CUBE_NETS), dims, root, perm);
      if (rects && variant === 'shifted') {
        const i = ri(random, 1, 5);
        const horizontal = chance(random);
        rects = rects.map((r, k) => (k === i ? { ...r, x: r.x + (horizontal ? 1 : 0), y: r.y + (horizontal ? 0 : 1) } : r));
      }
    }
    if (!rects) throw new Error('no unfolding');
    const verdict = folds(rects, dims);
    if (verdict !== (variant === 'valid')) throw new Error('variant disagrees with the check');
    const reason = variant === 'wrongSize' ? 'netWrongSize' : variant === 'shifted' ? 'netShifted' : 'netOverlap';
    const picked = yesNo(verdict, { yes: T(reason), no: T('netFoldsFine') });
    const { u } = unitsOf(random, 0);
    return make(ctx, 'cuboidNetValid', {
      promptKey: Q('cuboidValid'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2], u },
      solid: netsFigure([netOf(rects, { grid: true })], 'netGrid'),
      response: picked.response,
      explanationKey: X(verdict ? 'cuboidYes' : variant === 'wrongSize' ? 'cuboidWrongSize' : variant === 'shifted' ? 'cuboidShifted' : 'cuboidNoFold'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2], u },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

const keyOf = (c: Cell): string => c.join(',');

function missingFace(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const all = randomCells(random, CUBE_NETS);
    const removed = pick(random, all);
    const rest = all.filter((c) => c !== removed);
    const have = new Set(rest.map(keyOf));
    const around = new Map<string, Cell>();
    for (const [x, y] of rest) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c: Cell = [x + dx, y + dy];
      if (!have.has(keyOf(c))) around.set(keyOf(c), c);
    }
    const candidates = [...around.values()];
    const valid = candidates.filter((c) => isCubeNetCells([...rest, c]));
    const invalid = candidates.filter((c) => !isCubeNetCells([...rest, c]));
    if (valid.length === 0 || invalid.length === 0 || !valid.some((c) => keyOf(c) === keyOf(removed))) throw new Error('no clear choice');
    const chosen = shuffle([...shuffle(valid, random).slice(0, Math.min(valid.length, 3)), ...shuffle(invalid, random).slice(0, 5 - Math.min(valid.length, 3) + 1)], random).slice(0, 6);
    if (!chosen.some((c) => valid.includes(c)) || chosen.every((c) => valid.includes(c))) throw new Error('need both kinds');
    const everything = [...rest, ...chosen];
    const minX = Math.min(...everything.map((c) => c[0]));
    const maxY = Math.max(...everything.map((c) => c[1]));
    const rectOf = (c: Cell): NetRect => ({ x: c[0] - minX, y: maxY - c[1], w: 1, h: 1 });
    const ids = ['P', 'Q', 'R', 'S', 'T', 'U'];
    const slots = chosen.map((c, i) => ({ id: ids[i], rect: rectOf(c) }));
    const picked = multiOf(chosen.map((c, i) => ({ id: ids[i], right: valid.includes(c) })), random);
    return make(ctx, 'missingFace', {
      promptKey: Q('missingFace'),
      solid: netsFigure([netOf(rest.map(rectOf), { slots })], 'netSlots'),
      response: picked.response,
      explanationKey: X('missingFace'),
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function edgeGlue(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 7);
    const rects = unfoldOver(randomCells(random, CUBE_NETS), dims, ri(random, 0, 5), pick(random, PERMS));
    if (!rects || !folds(rects, dims)) throw new Error('no net');
    const pairs = shuffle(gluePairs(rects), random);
    const main = pairs[0];
    const value = sideLength(rects[main.a.rect], main.a.side);
    if (value !== sideLength(rects[main.b.rect], main.b.side)) throw new Error('glued sides differ');
    const decoys = pairs.slice(1).filter((p) => sideLength(rects[p.a.rect], p.a.side) !== value).slice(0, 2);
    if (decoys.length < 2) throw new Error('need two decoys');
    const sides = [
      { rect: main.a.rect, side: main.a.side, text: '?', value, tone: 'warn' as const },
      { rect: main.b.rect, side: main.b.side, text: num(value), value },
      ...decoys.map((p) => ({ rect: p.a.rect, side: p.a.side, text: num(sideLength(rects[p.a.rect], p.a.side)), value: sideLength(rects[p.a.rect], p.a.side) })),
    ];
    const { u } = unitsOf(random, 0);
    return make(ctx, 'edgeGlue', {
      promptKey: Q('glue'),
      promptValues: { u },
      solid: netsFigure([netOf(rects, { sides })], 'net'),
      response: answer(value),
      explanationKey: X('glue'),
      explanationValues: { value, u },
      traps: traps(value, decoys.map((p) => [sideLength(rects[p.a.rect], p.a.side), T('wrongPartner')])),
      answerText: num(value),
    });
  });
}

function whichFoldsCube(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const good = randomCells(random, CUBE_NETS);
    const bad = shuffle(NOT_CUBE_NETS, random).slice(0, 3).map((cells) => transformCells(cells, ri(random, 0, 7)));
    const entries = shuffle([good, ...bad], random);
    const ids = ['A', 'B', 'C', 'D'];
    const options: Option[] = entries.map((cells, i) => {
      const verdict = folds(rectsOfCells(cells), [1, 1, 1]);
      return { id: ids[i], right: verdict, why: verdict ? undefined : T(hasBlock(cells) ? 'netBlock' : 'netOverlap') };
    });
    if (options.filter((o) => o.right).length !== 1) throw new Error('exactly one net');
    const picked = choiceOf(options, random);
    return make(ctx, 'whichFoldsCube', {
      promptKey: Q('whichCube'),
      solid: { ...netsFigure(entries.map((cells, i) => netOf(rectsOfCells(cells), { caption: ids[i] })), 'nets') },
      response: picked.response,
      explanationKey: X('whichCube'),
      traps: picked.traps,
      answerText: options.find((o) => o.right)!.id,
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function cuboidNetPick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 1, 4);
    const make4 = (variant: Variant): NetRect[] | null => {
      const root = ri(random, 0, 5);
      const perm = pick(random, PERMS);
      if (variant === 'notNet') return unfoldOver(randomCells(random, NOT_CUBE_NETS), dims, root, perm);
      if (variant === 'wrongSize') {
        const other: Vec = [...dims] as Vec;
        const k = ri(random, 0, 2);
        other[k] += other[k] > 1 ? -1 : 1;
        return unfoldOver(randomCells(random, CUBE_NETS), other, root, perm);
      }
      const rects = unfoldOver(randomCells(random, CUBE_NETS), dims, root, perm);
      if (!rects || variant === 'valid') return rects;
      const i = ri(random, 1, 5);
      return rects.map((r, k) => (k === i ? { ...r, x: r.x + 1 } : r));
    };
    const variants = shuffle(['valid', 'wrongSize', 'shifted', 'notNet'] as Variant[], random);
    const nets = variants.map(make4);
    if (nets.some((r) => !r)) throw new Error('no unfolding');
    const ids = ['A', 'B', 'C', 'D'];
    const options: Option[] = nets.map((rects, i) => {
      const verdict = folds(rects!, dims);
      return { id: ids[i], right: verdict, why: verdict ? undefined : T(variants[i] === 'wrongSize' ? 'netWrongSize' : variants[i] === 'shifted' ? 'netShifted' : 'netOverlap') };
    });
    if (options.filter((o) => o.right).length !== 1) throw new Error('exactly one fits');
    const picked = choiceOf(options, random);
    const { u } = unitsOf(random, 0);
    return make(ctx, 'cuboidNetPick', {
      promptKey: Q('pick'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2], u },
      solid: netsFigure(nets.map((rects, i) => netOf(rects!, { caption: ids[i], grid: true })), 'nets', true),
      response: picked.response,
      explanationKey: X('pick'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2], u },
      traps: picked.traps,
      answerText: options.find((o) => o.right)!.id,
    });
  });
}

function dice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const cells = randomCells(random, CUBE_NETS);
    const rects = rectsOfCells(cells);
    const { faces } = checkBoxNet(rects, [1, 1, 1]);
    if (!faces) throw new Error('not a net');
    const pairs = shuffle([[1, 6], [2, 5], [3, 4]], random).map((pair) => (chance(random) ? pair : [pair[1], pair[0]]));
    const numberOf = (label: string): number => pairs['xyz'.indexOf(label[0])][label[1] === '+' ? 0 : 1];
    const target = ri(random, 0, 5);
    const value = numberOf(faces[target]);
    const oppositeNumber = numberOf(faceOpposite(faces[target]));
    if (value + oppositeNumber !== 7) throw new Error('opposite faces must add to 7');
    const faceText = Object.fromEntries(faces.map((label, i) => [i, i === target ? '?' : String(numberOf(label))]));
    const known = new Set(Object.values(faceText).filter((t) => t !== '?'));
    if (known.size !== 5) throw new Error('numbers repeat');
    return make(ctx, 'dice', {
      promptKey: Q('dice'),
      solid: netsFigure([netOf(rects, { faceText, shaded: [target] })], 'net'),
      response: answer(value),
      explanationKey: X('dice'),
      explanationValues: { opposite: oppositeNumber, value },
      traps: traps(value, [[oppositeNumber, T('diceOppositeNumber')]]),
      answerText: String(value),
    });
  });
}

function invalidWhy(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const cells = randomCells(random, NOT_CUBE_NETS);
    const rects = rectsOfCells(cells);
    const check = checkBoxNet(rects, [1, 1, 1]);
    const block = hasBlock(cells);
    if (check.ok || check.problem !== (block ? 'conflict' : 'duplicate')) throw new Error('unexpected reason');
    const right = block ? 'block' : 'overlap';
    const options: Option[] = [right, 'tooFew', 'sizes'].map((id) => ({ id, labelKey: K(`net.reason.${id}`), right: id === right, why: id === right ? undefined : T(`reason.${id}`) }));
    const picked = choiceOf(options, random);
    return make(ctx, 'invalidWhy', {
      promptKey: Q('why'),
      solid: netsFigure([netOf(rects)], 'net'),
      response: picked.response,
      explanationKey: X(`why.${right}`),
      traps: picked.traps,
      answerText: right,
    });
  });
}

function netToSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 6);
    const rects = unfoldOver(randomCells(random, CUBE_NETS), dims, ri(random, 0, 5), pick(random, PERMS));
    if (!rects || !folds(rects, dims)) throw new Error('no net');
    const total = rects.reduce((sum, r) => sum + r.w * r.h, 0);
    const [a, b, c] = dims.map((d) => rat(d));
    if (total !== surfaceOf(a, b, c).n) throw new Error('net area is not the surface area');
    const { u, u2 } = unitsOf(random, 0);
    const volume = dims[0] * dims[1] * dims[2];
    const edges = 4 * (dims[0] + dims[1] + dims[2]);
    return make(ctx, 'netToSurface', {
      promptKey: Q('netArea'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2], u, u2 },
      solid: netsFigure([netOf(rects, { grid: true })], 'netGrid'),
      response: answer(total),
      explanationKey: X('netArea'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2], total, u2 },
      traps: traps(total, [[volume, T('volumeForSurface')], [edges, T('edgesForSurface')], [dims[0] * dims[1] + dims[0] * dims[2] + dims[1] * dims[2], T('halfSurface')]]),
      answerText: num(total),
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { cubeNetYesNo, oppositeInNet, netToBox, cuboidNetValid, missingFace, edgeGlue, whichFoldsCube, cuboidNetPick, dice, invalidWhy, netToSurface };

export const netUnit = defineAlgUnit({
  id: 'cbNet',
  prefix: 'cuboidUnit.net',
  unit: 'cbNet',
  families: NET_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const netActivity = netUnit.activity;

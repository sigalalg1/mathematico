/**
 * Measuring with numbers: missing side from area, square side from a multiplication fact, tiling
 * (tile count versus area, and whether whole tiles fit), doubling dimensions, and reasoning
 * about area claims. Areas are always read from the cells of a rectangle.
 */
import type { Geo4Difficulty, Geo4Family, Geo4Question } from '../../question';
import { rectKeys, unionOfRects, type Rect } from '../../../geometry/grid/cells';
import { countQuestion, figureChoice, int, k, makeFigure, pick, rectDims, rectLayer, shuffled, unitText, YES_NO, type UnitId } from './common';
import { tilesByArea, tilesFitSameDirection } from './facts';

const areaOf = (w: number, h: number): number => unionOfRects([{ c: 0, r: 0, w, h }]).size;

// ------------------------------------------------------------------ missing side

const missingSide: Geo4Family = {
  family: 'missingSide',
  skill: 'Find the missing side of a rectangle from its area and one side (a multiplication fact in reverse).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const hard = difficulty === 'advanced';
    const w = hard ? int(r, 4, 12) : int(r, 2, 9);
    const h = hard ? int(r, 3, 12) : int(r, 2, 9);
    const len: UnitId = r() < 0.5 ? 'cm' : 'm';
    const area = areaOf(w, h);
    const rect: Rect = { c: 0, r: 0, w, h };
    return countQuestion({
      id,
      family: 'missingSide',
      difficulty,
      promptKey: k('q.missingSide'),
      promptParams: { area, w, len: unitText(len), unit: unitText(len === 'cm' ? 'cm2' : 'm2') },
      noteKey: k('note.missingSide'),
      figure: makeFigure([rectLayer(rect, 'shape', { units: false })], [...rectDims(rect, String(w), '?'), { x: w / 2, y: h / 2, text: String(area), tone: 'big' }]),
      answer: h,
      unit: len,
      feedbackKey: k('fb.missingSide'),
      feedbackParams: { area, w, h, len: unitText(len) },
      mistakes: [{ value: area - w, key: k('fb.missingSideSub'), params: { area, w, h, len: unitText(len) } }],
    });
  },
};

const squareSide: Geo4Family = {
  family: 'squareSide',
  skill: 'Side of a square from its area, using familiar multiplication facts (which number times itself?).',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const n = difficulty === 'advanced' ? int(r, 6, 12) : int(r, 3, 9);
    const len: UnitId = r() < 0.5 ? 'cm' : 'm';
    const area = n * n;
    return countQuestion({
      id,
      family: 'squareSide',
      difficulty,
      promptKey: k('q.squareSide'),
      promptParams: { area, unit: unitText(len === 'cm' ? 'cm2' : 'm2') },
      noteKey: k('note.squareSide'),
      answer: n,
      unit: len,
      feedbackKey: k('fb.squareSide'),
      feedbackParams: { n, area, len: unitText(len) },
      mistakes: [{ value: area / 2 === Math.floor(area / 2) ? area / 2 : -1, key: k('fb.squareSideHalf'), params: { n, area, len: unitText(len) } }],
    });
  },
};

// ------------------------------------------------------------------ tiling

interface TileLayout {
  a: number;
  b: number;
  p: number;
  q: number;
  floorW: number;
  floorH: number;
}

function tileLayout(r: () => number, difficulty: Geo4Difficulty): TileLayout {
  for (;;) {
    const a = int(r, 1, 3);
    const b = int(r, 1, 3);
    if (a * b < 2) continue;
    const p = int(r, 2, difficulty === 'advanced' ? 5 : 4);
    const q = int(r, 2, difficulty === 'advanced' ? 4 : 3);
    const floorW = a * p;
    const floorH = b * q;
    if (floorW <= 12 && floorH <= 9 && p * q >= 4) return { a, b, p, q, floorW, floorH };
  }
}

/** The floor drawn tile by tile: neighbouring tiles alternate tones so each whole tile can be told apart. */
function tilesFigure(l: TileLayout) {
  const even: string[] = [];
  const odd: string[] = [];
  for (let j = 0; j < l.q; j += 1) {
    for (let i = 0; i < l.p; i += 1) (((i + j) % 2 === 0 ? even : odd) as string[]).push(...rectKeys({ c: i * l.a, r: j * l.b, w: l.a, h: l.b }));
  }
  const floor: Rect = { c: 0, r: 0, w: l.floorW, h: l.floorH };
  return makeFigure(
    [
      { tone: 'shape', cells: even, units: false },
      { tone: 'alt', cells: odd, units: false },
    ],
    rectDims(floor),
  );
}

const tilesCount: Geo4Family = {
  family: 'tilesCount',
  skill: 'How many whole tiles cover a floor: floor area divided by tile area. The number of tiles is not the area.',
  difficulties: ['intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const l = tileLayout(r, difficulty);
    const area = areaOf(l.floorW, l.floorH);
    const tile = areaOf(l.a, l.b);
    const n = tilesByArea(l.floorW, l.floorH, l.a, l.b)!;
    return countQuestion({
      id,
      family: 'tilesCount',
      difficulty,
      promptKey: k('q.tilesCount'),
      promptParams: { w: l.floorW, h: l.floorH, a: l.a, b: l.b },
      noteKey: k('note.tilesCount'),
      figure: tilesFigure(l),
      answer: n,
      feedbackKey: k('fb.tilesCount'),
      feedbackParams: { area, tile, n, a: l.a, b: l.b, unit: unitText('m2') },
      mistakes: [{ value: area, key: k('fb.tilesNotArea'), params: { area, tile, n, unit: unitText('m2') } }],
    });
  },
};

const tilesArea: Geo4Family = {
  family: 'tilesArea',
  skill: 'The area covered by N whole tiles is N times the area of one tile (area, not the number of tiles).',
  difficulties: ['intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const l = tileLayout(r, difficulty);
    const n = l.p * l.q;
    const tile = areaOf(l.a, l.b);
    const area = n * tile;
    return countQuestion({
      id,
      family: 'tilesArea',
      difficulty,
      promptKey: k('q.tilesArea'),
      promptParams: { n, a: l.a, b: l.b, unit: unitText('m2') },
      figure: tilesFigure(l),
      answer: area,
      unit: 'm2',
      feedbackKey: k('fb.tilesArea'),
      feedbackParams: { n, tile, area, unit: unitText('m2') },
      mistakes: [{ value: n, key: k('fb.tilesCountNotArea'), params: { n, tile, area, unit: unitText('m2') } }],
    });
  },
};

type FitCase = 'fit' | 'trap' | 'plain';

const tilesFit: Geo4Family = {
  family: 'tilesFit',
  skill: 'Whole tiles laid the same way cover a floor exactly only when the tile sides fit the floor sides; equal total area is not enough.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const want: FitCase = pick(r, ['fit', 'trap', 'trap', 'plain'] as const);
    for (;;) {
      const a = int(r, 2, 4);
      const b = int(r, 2, 4);
      if (a === b && r() < 0.6) continue;
      const w = int(r, 4, 12);
      const h = int(r, 4, 9);
      const fits = tilesFitSameDirection(w, h, a, b);
      const byArea = tilesByArea(w, h, a, b);
      const got: FitCase = fits ? 'fit' : byArea !== null ? 'trap' : 'plain';
      if (got !== want) continue;
      const floor: Rect = { c: 0, r: 0, w, h };
      const tile: Rect = { c: w + 2, r: 0, w: a, h: b };
      const across = w % a === 0 && h % b === 0 ? w / a : w / b;
      const down = w % a === 0 && h % b === 0 ? h / b : h / a;
      return figureChoice({
        id,
        family: 'tilesFit',
        difficulty,
        promptKey: k('q.tilesFit'),
        promptParams: { w, h, a, b },
        noteKey: k('note.tilesFit'),
        figure: makeFigure(
          [
            { tone: 'shape', cells: rectKeys(floor), units: false },
            { tone: 'alt', cells: rectKeys(tile), units: true },
          ],
          [...rectDims(floor), { x: w + 2 + a / 2, y: -0.5, text: String(a), tone: 'dim' }, { x: w + 1.5, y: b / 2, text: String(b), tone: 'dim' }],
        ),
        options: YES_NO,
        columns: 2,
        correctId: fits ? 'yes' : 'no',
        explain: (): { messageKey: string; messageParams: Record<string, number> } =>
          fits
            ? { messageKey: k('fb.tilesFitYes'), messageParams: { across, down, n: across * down } }
            : byArea !== null
              ? { messageKey: k('fb.tilesFitTrap'), messageParams: { w, h, a, b, n: byArea } }
              : { messageKey: k('fb.tilesFitNo'), messageParams: { area: w * h, tile: a * b } },
      });
    }
  },
};

const tilesEnough: Geo4Family = {
  family: 'tilesEnough',
  skill: 'Are N tiles enough? Compare N with floor area divided by tile area (count of tiles, not area).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const l = tileLayout(r, difficulty);
    const need = l.p * l.q;
    const have = Math.max(1, need + pick(r, [-4, -3, -2, -1, 0, 1, 2, 3]));
    const enough = have >= need;
    return figureChoice({
      id,
      family: 'tilesEnough',
      difficulty,
      promptKey: k('q.tilesEnough'),
      promptParams: { w: l.floorW, h: l.floorH, a: l.a, b: l.b, have },
      noteKey: k('note.tilesEnough'),
      figure: tilesFigure(l),
      options: YES_NO,
      columns: 2,
      correctId: enough ? 'yes' : 'no',
      explain: () => ({
        messageKey: k(enough ? 'fb.tilesEnoughYes' : 'fb.tilesEnoughNo'),
        messageParams: { area: l.floorW * l.floorH, tile: l.a * l.b, need, have },
      }),
    });
  },
};

// ------------------------------------------------------------------ doubling

const doubleOne: Geo4Family = {
  family: 'doubleOne',
  skill: 'Doubling one side of a rectangle doubles its area.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 2, 5);
    const h = int(r, 2, 4);
    const width = r() < 0.5;
    const from: Rect = { c: 0, r: 0, w, h };
    const to: Rect = { c: w + 2, r: 0, w: width ? 2 * w : w, h: width ? h : 2 * h };
    const added = width ? { c: w + 2 + w, r: 0, w, h } : { c: w + 2, r: h, w, h };
    const answer = areaOf(to.w, to.h);
    return countQuestion({
      id,
      family: 'doubleOne',
      difficulty,
      promptKey: k('q.doubleOne'),
      promptParams: { w, h, side: `i18n:${k(width ? 'side.width' : 'side.height')}`, unit: unitText('cm2') },
      figure: makeFigure([rectLayer(from, 'a'), rectLayer({ ...to, w: width ? w : to.w, h: width ? to.h : h }, 'b'), rectLayer(added, 'alt')], [{ x: 0.5, y: -0.6, text: 'A', tone: 'label' }, { x: w + 2.5, y: -0.6, text: 'B', tone: 'label' }]),
      answer,
      unit: 'cm2',
      feedbackKey: k('fb.doubleOne'),
      feedbackParams: { before: w * h, after: answer, unit: unitText('cm2') },
      mistakes: [
        { value: w * h, key: k('fb.doubleOneSame'), params: { before: w * h, after: answer, unit: unitText('cm2') } },
        { value: 4 * w * h, key: k('fb.doubleOneBoth'), params: { before: w * h, after: answer, unit: unitText('cm2') } },
      ],
    });
  },
};

const FACTOR_OPTIONS = [
  { id: 'same', labelKey: k('opt.factorSame') },
  { id: 'x2', labelKey: k('opt.factor2') },
  { id: 'x4', labelKey: k('opt.factor4') },
  { id: 'x6', labelKey: k('opt.factor6') },
  { id: 'x9', labelKey: k('opt.factor9') },
];

const doubleBoth: Geo4Family = {
  family: 'doubleBoth',
  skill: 'How the area changes when one or both sides are scaled (both doubled: 4 times; one doubled, one halved: unchanged).',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const variant = pick(r, ['both2', 'both2', 'doubleHalf', 'double3', 'both3'] as const);
    const w = variant === 'doubleHalf' ? int(r, 2, 4) : int(r, 2, 4);
    const h = variant === 'doubleHalf' ? 2 * int(r, 1, 3) : int(r, 2, 4);
    const [nw, nh] = variant === 'both2' ? [2 * w, 2 * h] : variant === 'doubleHalf' ? [2 * w, h / 2] : variant === 'double3' ? [2 * w, 3 * h] : [3 * w, 3 * h];
    const before = areaOf(w, h);
    const after = areaOf(nw, nh);
    const ratio = after / before;
    const answer = ratio === 1 ? 'same' : `x${ratio}`;
    const from: Rect = { c: 0, r: 0, w, h };
    const to: Rect = { c: w + 2, r: 0, w: nw, h: nh };
    return figureChoice({
      id,
      family: 'doubleBoth',
      difficulty,
      promptKey: k(`q.scale.${variant}`),
      promptParams: { w, h, nw, nh },
      figure: makeFigure([rectLayer(from, 'a', { units: false }), rectLayer(to, 'b', { units: false })], [...rectDims(from), ...rectDims(to)]),
      options: shuffled(r, FACTOR_OPTIONS),
      columns: 2,
      correctId: answer,
      explain: () => ({ messageKey: k('fb.scale'), messageParams: { before, after, w, h, nw, nh } }),
    });
  },
};

// ------------------------------------------------------------------ area, not perimeter

const mixup: Geo4Family = {
  family: 'areaCalc',
  skill: 'Choose the calculation for area (rows x columns) and tell it from the ones that give a perimeter.',
  difficulties: ['intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 3, 9);
    let h = int(r, 3, 9);
    if (h === w) h += 1;
    const options = shuffled(r, [
      { id: 'mul', label: `${w} × ${h}` },
      { id: 'sum', label: `${w} + ${h}` },
      { id: 'twice', label: `2 × (${w} + ${h})` },
      { id: 'around', label: `${w} + ${h} + ${w} + ${h}` },
    ]);
    return figureChoice({
      id,
      family: 'areaCalc',
      difficulty,
      promptKey: k('q.areaCalc'),
      promptParams: { w, h },
      options,
      columns: 2,
      correctId: 'mul',
      explain: (picked): { messageKey: string; messageParams: Record<string, number> } =>
        picked === 'twice' || picked === 'around' || picked === 'sum'
          ? { messageKey: k('fb.mixPerimeterChoice'), messageParams: { w, h, area: w * h, p: 2 * (w + h) } }
          : { messageKey: k('fb.areaCalc'), messageParams: { w, h, area: w * h } },
    });
  },
};

const areaClaim: Geo4Family = {
  family: 'areaClaim',
  skill: 'Decide whether a claim about areas is true, by computing the areas.',
  difficulties: ['advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kind = pick(r, ['same', 'same', 'doubleOne', 'doubleBoth'] as const);
    if (kind === 'same') {
      const n = pick(r, [12, 16, 18, 20, 24, 30, 36]);
      const pairs: [number, number][] = [];
      for (let x = 2; x <= 12; x += 1) if (n % x === 0 && n / x >= 2 && n / x <= 12) pairs.push([x, n / x]);
      const [a, b] = pick(r, pairs);
      let [c, d] = pick(r, pairs);
      const same = r() < 0.5;
      if (!same) {
        c += 1;
        d = int(r, 2, 9);
        if (c * d === a * b) d += 1;
      }
      const truth = a * b === c * d;
      return figureChoice({
        id,
        family: 'areaClaim',
        difficulty,
        promptKey: k('q.claimSame'),
        promptParams: { a, b, c, d },
        options: YES_NO,
        columns: 2,
        correctId: truth ? 'yes' : 'no',
        explain: () => ({ messageKey: k(truth ? 'fb.claimSameYes' : 'fb.claimSameNo'), messageParams: { a, b, c, d, x: a * b, y: c * d } }),
      });
    }
    const w = int(r, 2, 6);
    const h = int(r, 2, 6);
    const before = areaOf(w, h);
    const after = kind === 'doubleOne' ? areaOf(2 * w, h) : areaOf(2 * w, 2 * h);
    const truth = after === 2 * before;
    return figureChoice({
      id,
      family: 'areaClaim',
      difficulty,
      promptKey: k(kind === 'doubleOne' ? 'q.claimDoubleOne' : 'q.claimDoubleBoth'),
      promptParams: { w, h },
      options: YES_NO,
      columns: 2,
      correctId: truth ? 'yes' : 'no',
      explain: () => ({ messageKey: k(truth ? 'fb.claimDoubleYes' : 'fb.claimDoubleNo'), messageParams: { before, after } }),
    });
  },
};

export const MEASURE_FAMILIES: Geo4Family[] = [missingSide, squareSide, tilesCount, tilesArea, tilesFit, tilesEnough, doubleOne, doubleBoth, mixup, areaClaim];

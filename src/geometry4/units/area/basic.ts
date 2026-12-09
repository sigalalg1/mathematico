/**
 * Area as covering with unit squares: counting, rows x columns, squares, comparing, rearranging,
 * units (cm2, m2) and estimates. Every answer is read from the cells of the figure, not from the
 * numbers the generator started with.
 */
import type { Geo4Family, Geo4Question } from '../../question';
import { unionOfRects, type Rect } from '../../../geometry/grid/cells';
import { sideLengthTexts } from '../../../geometry/grid/figure';
import { countQuestion, figureChoice, int, k, makeFigure, pick, rectDims, rectLayer, shuffled, unitText, type UnitId } from './common';
import { factorPairs } from './facts';

const lengthUnit = (r: () => number): { len: UnitId; area: UnitId } => (r() < 0.5 ? { len: 'cm', area: 'cm2' } : { len: 'm', area: 'm2' });

// ------------------------------------------------------------------ count the unit squares

const countSquares: Geo4Family = {
  family: 'countSquares',
  skill: 'Area is the number of equal unit squares that cover a shape: count them (rectangle or a shape made of two rectangles).',
  difficulties: ['basic'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    if (r() < 0.6) {
      const w = int(r, 2, 7);
      const h = int(r, 2, 5);
      const rect: Rect = { c: 0, r: 0, w, h };
      const cells = unionOfRects([rect]);
      return countQuestion({
        id,
        family: 'countSquares',
        difficulty,
        promptKey: k('q.countSquares'),
        figure: makeFigure([rectLayer(rect, 'shape')]),
        answer: cells.size,
        feedbackKey: k('fb.countRect'),
        feedbackParams: { w, h, area: cells.size },
      });
    }
    const bigW = int(r, 3, 6);
    const bigH = int(r, 3, 5);
    const w = int(r, 1, bigW - 1);
    const h = int(r, 1, bigH - 1);
    const cells = unionOfRects([
      { c: 0, r: 0, w: bigW, h },
      { c: 0, r: h, w, h: bigH - h },
    ]);
    return countQuestion({
      id,
      family: 'countSquares',
      difficulty,
      promptKey: k('q.countSquares'),
      figure: makeFigure([{ tone: 'shape', cells: [...cells] }]),
      answer: cells.size,
      feedbackKey: k('fb.countShape'),
      feedbackParams: { area: cells.size },
    });
  },
};

// ------------------------------------------------------------------ rows x columns

const rowsColumns: Geo4Family = {
  family: 'rowsColumns',
  skill: 'Rectangle area = rows x columns (length x width), with the unit cm2 or m2.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const basic = difficulty === 'basic';
    const w = basic ? int(r, 2, 7) : int(r, 4, 12);
    const h = basic ? int(r, 2, 5) : int(r, 3, 9);
    const { len, area } = lengthUnit(r);
    const rect: Rect = { c: 0, r: 0, w, h };
    const cells = unionOfRects([rect]);
    return countQuestion({
      id,
      family: 'rowsColumns',
      difficulty,
      promptKey: k('q.rowsColumns'),
      promptParams: { w, h, len: unitText(len), unit: unitText(area) },
      noteKey: basic ? k('note.rowsColumnsBasic') : k('note.rowsColumns'),
      figure: makeFigure([rectLayer(rect, 'shape', { units: basic })], rectDims(rect)),
      answer: cells.size,
      unit: area,
      feedbackKey: k('fb.rowsColumns'),
      feedbackParams: { w, h, area: cells.size, unit: unitText(area) },
      mistakes: [
        { value: 2 * (w + h), key: k('fb.mixPerimeter'), params: { w, h, p: 2 * (w + h), area: cells.size, unit: unitText(area) } },
        { value: w + h, key: k('fb.mixPerimeter'), params: { w, h, p: w + h, area: cells.size, unit: unitText(area) } },
      ],
    });
  },
};

const squareArea: Geo4Family = {
  family: 'squareArea',
  skill: 'Square area = side x side, with the unit cm2 or m2.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const basic = difficulty === 'basic';
    const s = basic ? int(r, 2, 6) : int(r, 5, 12);
    const { len, area } = lengthUnit(r);
    const rect: Rect = { c: 0, r: 0, w: s, h: s };
    const cells = unionOfRects([rect]);
    return countQuestion({
      id,
      family: 'squareArea',
      difficulty,
      promptKey: k('q.squareArea'),
      promptParams: { s, len: unitText(len), unit: unitText(area) },
      figure: s <= 8 ? makeFigure([rectLayer(rect, 'shape', { units: basic })], rectDims(rect)) : undefined,
      answer: cells.size,
      unit: area,
      feedbackKey: k('fb.squareArea'),
      feedbackParams: { s, area: cells.size, unit: unitText(area) },
      mistakes: [
        { value: 4 * s, key: k('fb.mixPerimeter'), params: { w: s, h: s, p: 4 * s, area: cells.size, unit: unitText(area) } },
        { value: 2 * s, key: k('fb.mixPerimeter'), params: { w: s, h: s, p: 2 * s, area: cells.size, unit: unitText(area) } },
      ],
    });
  },
};

// ------------------------------------------------------------------ compare areas

const CMP_OPTIONS = [
  { id: 'A', labelKey: k('opt.aBigger') },
  { id: 'B', labelKey: k('opt.bBigger') },
  { id: 'same', labelKey: k('opt.sameArea') },
];

const SAME_AREAS = [8, 12, 16, 18, 20, 24, 30, 36];

function comparePair(r: () => number, difficulty: 'basic' | 'intermediate' | 'advanced'): { a: Set<string>; b: Set<string>; rectA?: Rect; rectB?: Rect; lShape: boolean } {
  const same = r() < 0.45;
  const sizeCap = difficulty === 'basic' ? 6 : 10;
  const lShape = difficulty === 'advanced' && r() < 0.6;
  if (same) {
    for (let guard = 0; guard < 100; guard += 1) {
      const n = pick(r, SAME_AREAS);
      const pairs = factorPairs(n).filter(([x, y]) => x >= 2 && y <= sizeCap);
      if (pairs.length < 2) continue;
      const [p, q] = shuffled(r, pairs);
      const flip = (pair: [number, number]): [number, number] => (r() < 0.5 ? pair : [pair[1], pair[0]]);
      const [aw, ah] = flip(p);
      const [bw, bh] = flip(q);
      const rectB: Rect = { c: 0, r: 0, w: bw, h: bh };
      if (lShape) {
        // an L-shape with exactly the same area: a wide bar plus a shorter bar below it
        for (let tries = 0; tries < 300; tries += 1) {
          const wide = int(r, 3, 8);
          const barH = int(r, 1, 3);
          const narrow = int(r, 1, wide - 1);
          const narrowH = int(r, 1, 4);
          if (wide * barH + narrow * narrowH !== n) continue;
          const cellsL = unionOfRects([
            { c: 0, r: 0, w: wide, h: barH },
            { c: 0, r: barH, w: narrow, h: narrowH },
          ]);
          return { a: cellsL, b: unionOfRects([rectB]), rectB, lShape: true };
        }
        continue;
      }
      const rectA: Rect = { c: 0, r: 0, w: aw, h: ah };
      return { a: unionOfRects([rectA]), b: unionOfRects([rectB]), rectA, rectB, lShape: false };
    }
  }
  const maxH = Math.min(sizeCap, 6);
  let a: Set<string>;
  if (lShape) {
    const wide = int(r, 3, 8);
    const narrow = int(r, 1, wide - 1);
    const barH = int(r, 1, 3);
    a = unionOfRects([
      { c: 0, r: 0, w: wide, h: barH },
      { c: 0, r: barH, w: narrow, h: int(r, 1, 4) },
    ]);
  } else {
    a = unionOfRects([{ c: 0, r: 0, w: int(r, 2, sizeCap), h: int(r, 2, maxH) }]);
  }
  for (;;) {
    const rectB: Rect = { c: 0, r: 0, w: int(r, 2, sizeCap), h: int(r, 2, maxH) };
    if (rectB.w * rectB.h !== a.size) return { a, b: unionOfRects([rectB]), rectB, lShape };
  }
}

const compareAreas: Geo4Family = {
  family: 'compareAreas',
  skill: 'Compare the areas of two shapes (rectangles with equal area need not look alike; an L-shape can match a rectangle).',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const pair = comparePair(r, difficulty);
    const shapeA = pair.a;
    const shapeB = [...pair.b];
    const wA = Math.max(...[...shapeA].map((key) => Number(key.split(',')[0]))) + 1;
    const offset = wA + 2;
    const movedB = shapeB.map((key) => {
      const [c, row] = key.split(',').map(Number);
      return `${c + offset},${row}`;
    });
    const showUnits = difficulty === 'basic';
    const texts = [
      { x: 0.5, y: -0.6, text: 'A', tone: 'label' as const },
      { x: offset + 0.5, y: -0.6, text: 'B', tone: 'label' as const },
      ...(showUnits ? [] : [...sideLengthTexts(shapeA), ...sideLengthTexts(new Set(movedB))]),
    ];
    const areaA = shapeA.size;
    const areaB = shapeB.length;
    const answer = areaA === areaB ? 'same' : areaA > areaB ? 'A' : 'B';
    return figureChoice({
      id,
      family: 'compareAreas',
      difficulty,
      promptKey: k('q.compareAreas'),
      noteKey: showUnits ? undefined : k('note.compareAreas'),
      figure: makeFigure(
        [
          { tone: 'a', cells: [...shapeA], units: showUnits },
          { tone: 'b', cells: movedB, units: showUnits },
        ],
        texts,
      ),
      options: CMP_OPTIONS,
      columns: 1,
      correctId: answer,
      explain: () => ({ messageKey: k(answer === 'same' ? 'fb.compareSame' : 'fb.compare'), messageParams: { a: areaA, b: areaB } }),
    });
  },
};

// ------------------------------------------------------------------ rearranging keeps the area

const rearrange: Geo4Family = {
  family: 'rearrange',
  skill: 'Cutting a shape and moving its pieces keeps the area; a piece added or lost changes it.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 3, 5);
    const h = int(r, 2, 4);
    const change = pick(r, ['same', 'same', 'more', 'less'] as const);
    const stripLength = change === 'more' ? h + 1 : change === 'less' ? h - 1 : h;
    const base = unionOfRects([{ c: 0, r: 0, w, h }]);
    const offset = w + 2;
    const rest: string[] = [];
    for (let row = 0; row < h; row += 1) for (let c = 0; c < w - 1; c += 1) rest.push(`${c + offset},${row + 1}`);
    const strip: string[] = [];
    for (let c = 0; c < stripLength; c += 1) strip.push(`${c + offset},0`);
    const areaA = base.size;
    const areaB = rest.length + strip.length;
    const answer = areaA === areaB ? 'same' : areaA > areaB ? 'A' : 'B';
    return figureChoice({
      id,
      family: 'rearrange',
      difficulty,
      promptKey: k('q.rearrange'),
      noteKey: k('note.rearrange'),
      figure: makeFigure(
        [
          { tone: 'a', cells: [...base] },
          { tone: 'b', cells: rest },
          { tone: 'alt', cells: strip },
        ],
        [
          { x: 0.5, y: -0.6, text: 'A', tone: 'label' },
          { x: offset + 0.5, y: -0.6, text: 'B', tone: 'label' },
        ],
      ),
      options: CMP_OPTIONS,
      columns: 1,
      correctId: answer,
      explain: () => ({ messageKey: k(answer === 'same' ? 'fb.rearrangeSame' : 'fb.rearrangeChanged'), messageParams: { a: areaA, b: areaB } }),
    });
  },
};

// ------------------------------------------------------------------ units and estimates

const SMALL_THINGS = ['stamp', 'bookCover', 'phoneScreen'] as const;
const LARGE_THINGS = ['classroomFloor', 'playground', 'garden'] as const;

const unitChoice: Geo4Family = {
  family: 'unitChoice',
  skill: 'Choose the unit of area (cm2 for small things, m2 for large) and tell it from a unit of length.',
  difficulties: ['basic'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const small = r() < 0.5;
    const thing = pick(r, small ? SMALL_THINGS : LARGE_THINGS);
    const correct = small ? 'cm2' : 'm2';
    return figureChoice({
      id,
      family: 'unitChoice',
      difficulty,
      promptKey: k('q.unitChoice'),
      promptParams: { thing: `i18n:${k(`things.${thing}`)}` },
      options: [
        { id: 'cm', labelKey: k('unit.cm') },
        { id: 'cm2', labelKey: k('unit.cm2') },
        { id: 'm', labelKey: k('unit.m') },
        { id: 'm2', labelKey: k('unit.m2') },
      ],
      columns: 2,
      correctId: correct,
      explain: (picked) => ({
        messageKey: picked === 'cm' || picked === 'm' ? k('fb.unitLength') : k(small ? 'fb.unitSmall' : 'fb.unitLarge'),
        messageParams: { thing: `i18n:${k(`things.${thing}`)}` },
      }),
    });
  },
};

const ESTIMATES: { thing: string; value: number; unit: 'cm2' | 'm2' }[] = [
  { thing: 'stamp', value: 4, unit: 'cm2' },
  { thing: 'phoneScreen', value: 60, unit: 'cm2' },
  { thing: 'bookCover', value: 300, unit: 'cm2' },
  { thing: 'door', value: 2, unit: 'm2' },
  { thing: 'classroomFloor', value: 48, unit: 'm2' },
  { thing: 'playground', value: 400, unit: 'm2' },
];

const estimateArea: Geo4Family = {
  family: 'estimateArea',
  skill: 'Choose a sensible estimate for the area of an everyday object or floor, with its unit.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const item = pick(r, ESTIMATES);
    const options = shuffled(r, [
      { id: 'x1', label: String(item.value), labelKey: k(`unit.${item.unit}`) },
      { id: 'x10', label: String(item.value * 10), labelKey: k(`unit.${item.unit}`) },
      { id: 'x100', label: String(item.value * 100), labelKey: k(`unit.${item.unit}`) },
    ]);
    return figureChoice({
      id,
      family: 'estimateArea',
      difficulty,
      promptKey: k('q.estimateArea'),
      promptParams: { thing: `i18n:${k(`things.${item.thing}`)}` },
      noteKey: k('note.estimate'),
      options,
      columns: 3,
      correctId: 'x1',
      explain: () => ({ messageKey: k('fb.estimate'), messageParams: { thing: `i18n:${k(`things.${item.thing}`)}`, value: item.value, unit: unitText(item.unit) } }),
    });
  },
};

export const BASIC_FAMILIES: Geo4Family[] = [countSquares, rowsColumns, squareArea, compareAreas, rearrange, unitChoice, estimateArea];
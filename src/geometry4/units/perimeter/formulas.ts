/**
 * Perimeter from lengths (G4G-04): rectangle and square, polygon from its sides, L-shapes with some sides
 * missing, the missing side, different but equal calculations, and the common mistakes.
 */
import type { ChoiceOption, Geo4Family, Geo4Question } from '../../question';
import { boundarySegments, rectKeys, shapeFacts, sideLengthTexts, unionOfRects, type Rect } from '../../../geometry/grid';
import type { FigureText } from '../../../geometry/grid/figure';
import { countQuestion, figureChoice, int, k, lengthUnit, makeFigure, pick, rectDims, rectLayer, shapeFigure, shuffled, unitText } from './common';

const listText = (sides: readonly number[]): string => sides.join(', ');

// ------------------------------------------------------------------ rectangle and square

const rectPerimeter: Geo4Family = {
  family: 'rectPerimeter',
  skill: 'Perimeter of a rectangle from its length and width: all four sides, 2 x (length + width).',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const basic = difficulty === 'basic';
    const w = basic ? int(r, 3, 7) : int(r, 5, 15);
    let h = basic ? int(r, 2, 5) : int(r, 3, 11);
    // a square is a different question, and an area equal to the perimeter would make the usual mix-up look right
    while (h === w || w * h === 2 * (w + h)) h += 1;
    const { len } = lengthUnit(r);
    const rect: Rect = { c: 0, r: 0, w, h };
    const p = 2 * (w + h);
    const params = { w, h, p, area: w * h, len: unitText(len), half: w + h };
    return countQuestion({
      id,
      family: 'rectPerimeter',
      difficulty,
      promptKey: k('q.rectPerimeter'),
      promptParams: { w, h, len: unitText(len) },
      noteKey: basic ? k('note.rectBasic') : undefined,
      figure: w <= 12 ? makeFigure([rectLayer(rect, 'shape', { units: basic })], rectDims(rect)) : undefined,
      answer: p,
      unit: len,
      feedbackKey: k('fb.rectPerimeter'),
      feedbackParams: params,
      mistakes: [
        { value: w * h, key: k('fb.mixArea'), params },
        { value: w + h, key: k('fb.twoSides'), params },
        { value: 2 * w + h, key: k('fb.threeSides'), params },
        { value: w + 2 * h, key: k('fb.threeSides'), params },
      ],
    });
  },
};

const squarePerimeter: Geo4Family = {
  family: 'squarePerimeter',
  skill: 'Perimeter of a square: four equal sides, 4 x side.',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    let s = difficulty === 'basic' ? int(r, 2, 8) : int(r, 6, 25);
    if (s === 4) s = 5; // 4 x 4 = 16 = 4 x 4: the area and the perimeter would be the same number
    const { len } = lengthUnit(r);
    const rect: Rect = { c: 0, r: 0, w: s, h: s };
    const params = { s, p: 4 * s, area: s * s, len: unitText(len) };
    return countQuestion({
      id,
      family: 'squarePerimeter',
      difficulty,
      promptKey: k('q.squarePerimeter'),
      promptParams: { s, len: unitText(len) },
      figure: s <= 9 ? makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect)) : undefined,
      answer: 4 * s,
      unit: len,
      feedbackKey: k('fb.squarePerimeter'),
      feedbackParams: params,
      mistakes: [
        { value: s * s, key: k('fb.mixArea'), params },
        { value: 2 * s, key: k('fb.twoSides'), params },
        { value: 3 * s, key: k('fb.threeSides'), params },
      ],
    });
  },
};

// ------------------------------------------------------------------ polygon from its sides

const POLY_NAMES = new Map([[3, 'triangle'], [4, 'quadrilateral'], [5, 'pentagon'], [6, 'hexagon'], [7, 'heptagon']]);

/** Whole-number sides of a polygon that can exist: the longest side is shorter than the sum of the others. */
function validSides(r: () => number, n: number, max: number): number[] {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const sides = Array.from({ length: n }, () => int(r, 2, max));
    const longest = Math.max(...sides);
    if (longest < sides.reduce((a, b) => a + b, 0) - longest) return sides;
  }
  return Array.from({ length: n }, () => max);
}

const sidesSum: Geo4Family = {
  family: 'sidesSum',
  skill: 'Perimeter of a polygon from its side lengths (add them all, or n x side for a regular polygon).',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len } = lengthUnit(r);
    const basic = difficulty === 'basic';
    const n = basic ? int(r, 3, 5) : int(r, 5, 7);
    const shape = `i18n:${k(`poly.${POLY_NAMES.get(n)}`)}`;
    if (!basic && r() < 0.4) {
      const s = int(r, 3, 12);
      const params = { n, s, p: n * s, len: unitText(len), shape };
      return countQuestion({
        id,
        family: 'sidesSum',
        difficulty,
        promptKey: k('q.regular'),
        promptParams: { shape, n, s, len: unitText(len) },
        answer: n * s,
        unit: len,
        feedbackKey: k('fb.regular'),
        feedbackParams: params,
        mistakes: [{ value: s * s, key: k('fb.mixArea'), params: { ...params, area: s * s } }, { value: (n - 1) * s, key: k('fb.missedSide'), params }],
      });
    }
    const sides = validSides(r, n, basic ? 9 : 14);
    const p = sides.reduce((a, b) => a + b, 0);
    const params = { n, p, list: listText(sides), len: unitText(len), shape };
    return countQuestion({
      id,
      family: 'sidesSum',
      difficulty,
      promptKey: k('q.sides'),
      promptParams: { shape, n, list: listText(sides), len: unitText(len) },
      answer: p,
      unit: len,
      feedbackKey: k('fb.sides'),
      feedbackParams: params,
      mistakes: [{ value: p - sides[sides.length - 1], key: k('fb.missedSide'), params }],
    });
  },
};

// ------------------------------------------------------------------ L-shapes, some side lengths not written

/** A rectangle with a rectangular notch cut from one corner: an L-shape whose perimeter equals that of its bounding rectangle. */
function lShape(r: () => number): { cells: Set<string>; box: Rect } {
  const w = int(r, 4, 9);
  const h = int(r, 4, 7);
  const nw = int(r, 1, w - 2);
  const nh = int(r, 1, h - 2);
  const cells = unionOfRects([{ c: 0, r: 0, w, h }]);
  const corner = int(r, 0, 3);
  const nc = corner % 2 === 0 ? 0 : w - nw;
  const nr = corner < 2 ? 0 : h - nh;
  for (const key of rectKeys({ c: nc, r: nr, w: nw, h: nh })) cells.delete(key);
  return { cells, box: { c: 0, r: 0, w, h } };
}

const lShapePerimeter: Geo4Family = {
  family: 'lShapePerimeter',
  skill: 'Perimeter of an L-shaped (concave) polygon from the lengths written on its sides; at the harder level two sides are not written and must be found.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { cells, box } = lShape(r);
    const hide = difficulty === 'advanced';
    const segments = boundarySegments(cells);
    const onBorder = (s: (typeof segments)[number]) =>
      (s.y1 === s.y2 && (s.y1 === box.r || s.y1 === box.r + box.h)) || (s.x1 === s.x2 && (s.x1 === box.c || s.x1 === box.c + box.w));
    const shown = segments.filter((s) => !hide || onBorder(s));
    const texts: FigureText[] = sideLengthTexts(cells).filter((_, i) => !hide || onBorder(segments[i]));
    const facts = shapeFacts(cells);
    const { len } = lengthUnit(r);
    const shownSum = shown.reduce((sum, s) => sum + s.length, 0);
    const params = { p: facts.perimeter, area: facts.area, shown: shownSum, len: unitText(len), w: box.w, h: box.h };
    return countQuestion({
      id,
      family: 'lShapePerimeter',
      difficulty,
      promptKey: k(hide ? 'q.lShapeHidden' : 'q.lShape'),
      promptParams: { len: unitText(len) },
      noteKey: hide ? k('note.lShapeHidden') : k('note.lShape'),
      figure: shapeFigure(cells, texts, false),
      answer: facts.perimeter,
      unit: len,
      feedbackKey: hide ? k('fb.lShapeHidden') : k('fb.lShape'),
      feedbackParams: params,
      mistakes: [
        { value: facts.area, key: k('fb.mixArea'), params },
        ...(hide && shownSum !== facts.perimeter ? [{ value: shownSum, key: k('fb.missedSides'), params }] : []),
      ],
    });
  },
};

// ------------------------------------------------------------------ the missing side

const missingSide: Geo4Family = {
  family: 'missingSide',
  skill: 'Find a missing side from the perimeter: half the perimeter is length + width (rectangle), a quarter is the side (square), or subtract the known sides of a polygon.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { len } = lengthUnit(r);
    const variant = difficulty === 'intermediate' ? pick(r, ['rect', 'rect', 'square'] as const) : pick(r, ['rect', 'polygon', 'polygon'] as const);
    if (variant === 'square') {
      const s = int(r, 3, 15);
      const params = { p: 4 * s, s, len: unitText(len) };
      return countQuestion({
        id,
        family: 'missingSide',
        difficulty,
        promptKey: k('q.missingSquare'),
        promptParams: { p: 4 * s, len: unitText(len) },
        answer: s,
        unit: len,
        feedbackKey: k('fb.missingSquare'),
        feedbackParams: params,
        mistakes: [{ value: 2 * s, key: k('fb.divTwo'), params }],
      });
    }
    if (variant === 'polygon') {
      const n = int(r, 4, 6);
      const sides = validSides(r, n, 12);
      const p = sides.reduce((a, b) => a + b, 0);
      const known = sides.slice(0, -1);
      const params = { p, list: listText(known), missing: sides[n - 1], len: unitText(len), n, known: p - sides[n - 1] };
      return countQuestion({
        id,
        family: 'missingSide',
        difficulty,
        promptKey: k('q.missingPoly'),
        promptParams: { shape: `i18n:${k(`poly.${POLY_NAMES.get(n)}`)}`, p, list: listText(known), len: unitText(len) },
        answer: sides[n - 1],
        unit: len,
        feedbackKey: k('fb.missingPoly'),
        feedbackParams: params,
        mistakes: [{ value: p, key: k('fb.mixTotal'), params }],
      });
    }
    const w = int(r, 3, difficulty === 'intermediate' ? 10 : 15);
    const h = int(r, 2, difficulty === 'intermediate' ? 8 : 12);
    const p = 2 * (w + h);
    const rect: Rect = { c: 0, r: 0, w: Math.min(w, 12), h: Math.min(h, 12) };
    const params = { p, w, h, half: p / 2, len: unitText(len), twice: 2 * h };
    return countQuestion({
      id,
      family: 'missingSide',
      difficulty,
      promptKey: k('q.missingRect'),
      promptParams: { p, w, len: unitText(len) },
      figure: w <= 12 && h <= 12 ? makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect, String(w), '?')) : undefined,
      answer: h,
      unit: len,
      feedbackKey: k('fb.missingRect'),
      feedbackParams: params,
      mistakes: [
        { value: p / 2, key: k('fb.halfOnly'), params },
        { value: p - 2 * w, key: k('fb.noHalve'), params },
        { value: p - w, key: k('fb.minusOne'), params },
      ],
    });
  },
};

// ------------------------------------------------------------------ equivalent calculations

interface Calc {
  id: string;
  text: (w: number, h: number) => string;
  value: (w: number, h: number) => number;
}

const RIGHT_CALCS: Calc[] = [
  { id: 'doubleSum', text: (w, h) => `2 × (${w} + ${h})`, value: (w, h) => 2 * (w + h) },
  { id: 'allSides', text: (w, h) => `${w} + ${w} + ${h} + ${h}`, value: (w, h) => 2 * w + 2 * h },
  { id: 'twoTwo', text: (w, h) => `2 × ${w} + 2 × ${h}`, value: (w, h) => 2 * w + 2 * h },
  { id: 'sumTwice', text: (w, h) => `(${w} + ${h}) + (${w} + ${h})`, value: (w, h) => 2 * (w + h) },
];

const WRONG_CALCS: Calc[] = [
  { id: 'area', text: (w, h) => `${w} × ${h}`, value: (w, h) => w * h },
  { id: 'twoSides', text: (w, h) => `${w} + ${h}`, value: (w, h) => w + h },
  { id: 'threeSides', text: (w, h) => `2 × ${w} + ${h}`, value: (w, h) => 2 * w + h },
  { id: 'doubleProduct', text: (w, h) => `2 × ${w} × ${h}`, value: (w, h) => 2 * w * h },
  { id: 'fourSame', text: (w) => `4 × ${w}`, value: (w) => 4 * w },
];

const strategyChoice: Geo4Family = {
  family: 'strategyChoice',
  skill: 'Different calculations give the same perimeter (2 x (l + w), l + l + w + w, 2 x l + 2 x w); others do not (l x w, l + w).',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const askGives = difficulty === 'basic' || r() < 0.5;
    for (let attempt = 0; ; attempt += 1) {
      const w = int(r, 3, 9);
      const h = int(r, 2, 8);
      const p = 2 * (w + h);
      const rights = shuffled(r, RIGHT_CALCS).slice(0, askGives ? 1 : 3);
      const wrongs = WRONG_CALCS.filter((c) => c.value(w, h) !== p);
      if (w === h || wrongs.length < 3) continue;
      const wrongPick = shuffled(r, wrongs).slice(0, askGives ? 3 : 1);
      // The wrong calculations (already different from the perimeter) must also differ from each other.
      const values = wrongPick.map((c) => c.value(w, h));
      if (new Set(values).size !== values.length && attempt < 100) continue;
      const items = shuffled(r, [...rights, ...wrongPick]);
      const options: ChoiceOption[] = items.map((c) => ({ id: c.id, label: c.text(w, h) }));
      const target = askGives ? rights[0] : wrongPick[0];
      const rect: Rect = { c: 0, r: 0, w, h };
      return figureChoice({
        id,
        family: 'strategyChoice',
        difficulty,
        promptKey: k(askGives ? 'q.strategyGives' : 'q.strategyNot'),
        promptParams: { w, h },
        figure: makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect)),
        options,
        correctId: target.id,
        columns: 2,
        explain: (picked) => {
          const chosen = items.find((c) => c.id === picked) ?? target;
          return { messageKey: k(askGives ? 'fb.strategyGives' : 'fb.strategyNot'), messageParams: { w, h, p, expr: chosen.text(w, h), value: chosen.value(w, h), right: target.text(w, h) } };
        },
      });
    }
  },
};

type ErrorKind = 'twoSides' | 'area' | 'threeSides' | 'none';

const errorFind: Geo4Family = {
  family: 'errorFind',
  skill: 'Find the mistake in a perimeter calculation: adding only two sides, three sides, finding the area instead, or no mistake.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const kinds: ErrorKind[] = difficulty === 'advanced' && r() < 0.3 ? ['none'] : ['twoSides', 'area', 'threeSides'];
    const kind = pick(r, kinds);
    let w = int(r, 4, 12);
    let h = int(r, 3, 9);
    if (h === w) h += 1;
    while (w * h === 2 * (w + h)) w += 1;
    const p = 2 * (w + h);
    const shown: Record<ErrorKind, { text: string; value: number }> = {
      twoSides: { text: `${w} + ${h}`, value: w + h },
      area: { text: `${w} × ${h}`, value: w * h },
      threeSides: { text: `${w} + ${w} + ${h}`, value: 2 * w + h },
      none: { text: `2 × (${w} + ${h})`, value: p },
    };
    const options: ChoiceOption[] = shuffled(r, ['twoSides', 'area', 'threeSides', 'none'] as const).map((kk) => ({ id: kk, labelKey: k(`err.${kk}`) }));
    const name = pick(r, [0, 1, 2, 3, 4]);
    return figureChoice({
      id,
      family: 'errorFind',
      difficulty,
      promptKey: k('q.errorFind'),
      promptParams: { name: `i18n:geometry4.names.n${name}`, w, h, calc: `${shown[kind].text} = ${shown[kind].value}` },
      options,
      correctId: kind,
      columns: 1,
      explain: () => ({ messageKey: k(`fb.error.${kind}`), messageParams: { w, h, p, value: shown[kind].value, area: w * h } }),
    });
  },
};

export const FORMULA_FAMILIES: Geo4Family[] = [rectPerimeter, squarePerimeter, sidesSum, lShapePerimeter, missingSide, strategyChoice, errorFind];

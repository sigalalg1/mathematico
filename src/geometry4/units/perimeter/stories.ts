/**
 * Perimeter and area in stories (G4G-04): fencing, paving and paths, choosing the data that matters,
 * lengths in cm / m against areas in cm2 / m2, and claims that mix the two measures up.
 */
import type { ChoiceOption, Geo4Family, Geo4Question } from '../../question';
import { boundaryLength, rectKeys, unionOfRects, type Rect } from '../../../geometry/grid';
import { countQuestion, figureChoice, int, k, makeFigure, pairFigure, pick, rectDims, rectLayer, shuffled, unitText } from './common';

// ------------------------------------------------------------------ fencing

const fencing: Geo4Family = {
  family: 'fencing',
  skill: 'Fence length is a perimeter: all the way round, only the sides that need a fence (a wall, a gate), and the cost of the fence.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 5, 14);
    const h = int(r, 3, 10);
    const rect: Rect = { c: 0, r: 0, w, h };
    const p = boundaryLength(new Set(rectKeys(rect)));
    const variant = difficulty === 'intermediate' ? pick(r, ['all', 'wall', 'all'] as const) : pick(r, ['wall', 'gate', 'cost'] as const);
    const gate = int(r, 1, 3);
    const price = pick(r, [3, 4, 5, 6]);
    const answers = { all: p, wall: p - w, gate: p - gate, cost: (p - gate) * price };
    const params = { w, h, p, area: w * h, gate, price, fence: p - gate, wallSide: w, len: unitText('m') };
    const figure = w <= 12 ? makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect)) : undefined;
    return countQuestion({
      id,
      family: 'fencing',
      difficulty,
      promptKey: k(`q.fencing.${variant}`),
      promptParams: { w, h, gate, price },
      figure,
      answer: answers[variant],
      unit: variant === 'cost' ? undefined : 'm',
      feedbackKey: k(`fb.fencing.${variant}`),
      feedbackParams: params,
      mistakes: [
        { value: w * h, key: k('fb.mixArea'), params },
        ...(variant === 'wall' ? [{ value: p, key: k('fb.wallForgot'), params }] : []),
        ...(variant === 'gate' ? [{ value: p, key: k('fb.gateForgot'), params }] : []),
        ...(variant === 'cost' ? [{ value: p - gate, key: k('fb.costNotLength'), params }, { value: p * price, key: k('fb.gateForgot'), params }] : []),
      ],
    });
  },
};

// ------------------------------------------------------------------ paving and paths

const paving: Geo4Family = {
  family: 'paving',
  skill: 'A path around a pool: the tiles that cover the path are an area, the fence along its outer edge and the edging along the pool are perimeters.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 3, 7);
    const h = int(r, 2, 5);
    const pool: Rect = { c: 1, r: 1, w, h };
    const outer: Rect = { c: 0, r: 0, w: w + 2, h: h + 2 };
    const outerCells = unionOfRects([outer]);
    const poolCells = unionOfRects([pool]);
    const strip = [...outerCells].filter((key) => !poolCells.has(key));
    const variant = difficulty === 'intermediate' ? pick(r, ['tiles', 'edging'] as const) : pick(r, ['tiles', 'fence', 'edging'] as const);
    const answers = { tiles: strip.length, fence: boundaryLength(outerCells), edging: boundaryLength(poolCells) };
    const params = { w, h, tiles: strip.length, outerP: boundaryLength(outerCells), p: boundaryLength(poolCells), outerW: w + 2, outerH: h + 2, area: w * h, len: unitText('m'), unit: unitText('m2') };
    return countQuestion({
      id,
      family: 'paving',
      difficulty,
      promptKey: k(`q.paving.${variant}`),
      promptParams: { w, h },
      figure: makeFigure([{ tone: 'shape', cells: [...poolCells] }, { tone: 'strip', cells: strip }]),
      answer: answers[variant],
      unit: variant === 'tiles' ? 'm2' : 'm',
      feedbackKey: k(`fb.paving.${variant}`),
      feedbackParams: params,
      mistakes: [
        ...(variant === 'tiles' ? [{ value: boundaryLength(outerCells), key: k('fb.pavingPerimeter'), params }, { value: params.area, key: k('fb.poolOnly'), params }] : []),
        ...(variant === 'fence' ? [{ value: boundaryLength(poolCells), key: k('fb.pathInner'), params }, { value: strip.length, key: k('fb.pavingTiles'), params }] : []),
        ...(variant === 'edging' ? [{ value: boundaryLength(outerCells), key: k('fb.pathOuter'), params }, { value: strip.length, key: k('fb.pavingTiles'), params }] : []),
      ],
    });
  },
};

// ------------------------------------------------------------------ choose the relevant data

const relevantData: Geo4Family = {
  family: 'relevantData',
  skill: 'A story with extra numbers: use only the length and width (not the cost, the number of children or windows) to find the fence length or the covered area.',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const w = int(r, 6, 15);
    const h = int(r, 3, 9);
    const extra = int(r, 2, 9);
    const price = pick(r, [3, 4, 5, 6, 8]);
    const area = r() < 0.5;
    const answer = area ? w * h : 2 * (w + h);
    const params = { w, h, p: 2 * (w + h), area: w * h, extra, price, cost: answer * price };
    return countQuestion({
      id,
      family: 'relevantData',
      difficulty,
      promptKey: k(area ? 'q.relevant.area' : 'q.relevant.perimeter'),
      promptParams: { w, h, extra, price },
      noteKey: k('note.relevant'),
      answer,
      unit: area ? 'm2' : 'm',
      feedbackKey: k(area ? 'fb.relevant.area' : 'fb.relevant.perimeter'),
      feedbackParams: params,
      mistakes: [
        { value: answer * price, key: k('fb.relevantCost'), params },
        { value: area ? 2 * (w + h) : w * h, key: k(area ? 'fb.mixPerimeter' : 'fb.mixArea'), params },
        { value: answer + extra, key: k('fb.relevantExtra'), params },
      ],
    });
  },
};

type Fact = 'length' | 'width' | 'side' | 'cost' | 'kids';

const whichData: Geo4Family = {
  family: 'whichData',
  skill: 'Choose the information that is needed: a rectangle needs its length and width, a square only one side, never the cost or the number of people.',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const square = r() < 0.4;
    const area = r() < 0.5;
    const combos: Fact[][] = square
      ? [['side'], ['cost'], ['kids'], ['cost', 'kids']]
      : [['length', 'width'], ['length', 'cost'], ['width', 'kids'], ['cost', 'kids']];
    const options: ChoiceOption[] = shuffled(r, combos).map((combo) => ({ id: combo.join('+'), labelKey: k(`facts.${combo.join('+')}`) }));
    const correct = combos[0].join('+');
    return figureChoice({
      id,
      family: 'whichData',
      difficulty,
      promptKey: k(`q.which.${square ? 'square' : 'rect'}.${area ? 'area' : 'perimeter'}`),
      options,
      correctId: correct,
      columns: 1,
      explain: () => ({ messageKey: k(`fb.which.${square ? 'square' : 'rect'}`), messageParams: {} }),
    });
  },
};

// ------------------------------------------------------------------ claims that mix the two measures up

type Claim = 'areaBigger' | 'sameArea' | 'samePerimeter';

const claimCheck: Geo4Family = {
  family: 'claimCheck',
  skill: 'Check a claim about two rectangles: a larger area does not mean a larger perimeter, and equal areas (or equal perimeters) do not mean the other measure is equal.',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const claim = pick(r, ['areaBigger', 'sameArea', 'samePerimeter'] as Claim[]);
    for (let attempt = 0; ; attempt += 1) {
      const x = { a: int(r, 1, 7), b: int(r, 2, 7) };
      const y = { a: int(r, 1, 7), b: int(r, 2, 7) };
      const area = (d: { a: number; b: number }) => d.a * d.b;
      const per = (d: { a: number; b: number }) => 2 * (d.a + d.b);
      const premise = claim === 'areaBigger' ? area(x) > area(y) : claim === 'sameArea' ? area(x) === area(y) : per(x) === per(y);
      if (!premise && attempt < 3000) continue;
      const truth = claim === 'areaBigger' ? per(x) > per(y) : claim === 'sameArea' ? per(x) === per(y) : area(x) === area(y);
      const a: Rect = { c: 0, r: 0, w: x.b, h: x.a };
      const b: Rect = { c: 0, r: 0, w: y.b, h: y.a };
      const params = { aw: x.b, ah: x.a, bw: y.b, bh: y.a, aa: area(x), ab: area(y), pa: per(x), pb: per(y) };
      return figureChoice({
        id,
        family: 'claimCheck',
        difficulty,
        promptKey: k(`q.claim.${claim}`),
        figure: pairFigure(unionOfRects([a]), unionOfRects([b]), false),
        options: [
          { id: 'true', labelKey: k('opt.true') },
          { id: 'false', labelKey: k('opt.false') },
        ],
        correctId: truth ? 'true' : 'false',
        columns: 2,
        explain: () => ({ messageKey: k(`fb.claim.${claim}.${truth ? 'true' : 'false'}`), messageParams: params }),
      });
    }
  },
};

export const STORY_FAMILIES: Geo4Family[] = [fencing, paving, relevantData, whichData, claimCheck];

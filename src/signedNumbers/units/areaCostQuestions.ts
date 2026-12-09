/**
 * Perimeter and area in everyday money problems (textbook ch. 33: tiling a
 * floor, painting a wall, fencing a garden, a shade sail with cables): a price
 * per tile, per square metre or per metre of length, and a total cost in
 * shekels. Lengths are in metres (tiles in centimetres where the book does
 * so), the cost in shekels. Every quantity is an exact rational, the tiles
 * always fit exactly (no cutting, no gaps) and the cost of every question is a
 * whole number of shekels. The wrong answers are the real slips: a price that
 * was forgotten, the window that was not taken away, the corners of a path,
 * the price per tile compared instead of the total.
 */
import { add, mul, rat, sub, type Rational } from '../rational';
import { display } from '../exprTree';
import type { SignedQuestion } from '../question';
import { K, SUMMARY, answer, chance, figureOf, given, makeFor, num, pick, rectRaw, renamed, ri, rightAt, sound, traps, vertexNames, type Ctx, type Num } from './areaKit';
import { area } from './areaKit';

const Q = (name: string): string => K(`cost.q.${name}`);
const X = (name: string): string => K(`cost.x.${name}`);
const T = (name: string): string => K(`cost.trap.${name}`);

const div = (a: Rational, b: Rational): Rational => rat(a.n * b.d, a.d * b.n);
const times = (...values: Rational[]): Rational => values.reduce((product, value) => mul(product, value), rat(1));
const whole = (value: Rational): boolean => value.d === 1;
const cm = (value: number): Rational => rat(value, 100);

/** Prices in shekels: per tile, per square metre or per metre of fence. */
const PRICES = [10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50, 60, 75, 80, 90, 120];
const SIDES_CM = [20, 25, 40, 50, 60, 80];

export const COST_SKILLS: Record<string, string> = {
  priceTiles: 'Tiling a floor: count the tiles from the sides in metres and centimetres, then the cost from the price per tile',
  priceArea: 'Painting a wall: its area (less a window or a door) times the price per square metre',
  priceFence: 'Fencing a garden: the perimeter (less a gate) times the price per metre',
  priceBorder: 'A room covered with tiles except for a border along the walls: the inner rectangle, the tiles and the cost',
  pricePath: 'Tiles for a path around a lawn: the area of the path divided by the area of one tile',
  priceCompare: 'Two offers for the same floor: the total cost of each, not only the price of one tile',
};
export const TRIANGLE_COST_SKILL = 'A triangular bed (a right triangle): half the product of the legs times the price per square metre';

const wholeCost = (value: Rational): Rational => {
  if (!whole(value) || value.n <= 0) throw new Error('cost is not a whole number of shekels');
  return value;
};

/** The rectangle of a room with its two sides in metres. */
function roomFigure(random: () => number, w: Num, h: Num) {
  const names = vertexNames(random, 4);
  return figureOf(random, renamed(rectRaw(w, h), names), { outline: names, sides: [given(names[0], names[1], w), given(names[1], names[2], h)], measures: [], summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
}

// --- tiles -------------------------------------------------------------------------------------------------------------------

function priceTiles(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const nx = ri(random, 4, 12);
    const ny = ri(random, 3, 9);
    const side = pick(random, SIDES_CM);
    const w = cm(nx * side);
    const h = cm(ny * side);
    const count = nx * ny;
    const price = pick(random, PRICES);
    const asksCost = ctx.difficulty === 'basic' ? chance(random, 0.6) : chance(random, 0.8);
    const figure = roomFigure(random, w, h);
    const roomArea = times(w, h);
    if (!asksCost) {
      return make(ctx, 'priceTiles', {
        promptKey: Q('tilesCount'),
        promptValues: { w: num(w), h: num(h), s: side },
        poly: figure,
        response: answer(count),
        explanationKey: X('tilesCount'),
        explanationValues: { w: num(w), h: num(h), s: side, nx, ny, count },
        steps: [display(`${nx} × ${ny} = ${count}`)],
        traps: traps(count, [
          [nx + ny, T('tilesAlongTwoWalls')],
          [2 * (nx + ny), T('tilesAroundRoom')],
          [Math.round((nx * side * ny * side) / side), T('areaOverSide')],
        ]),
        answerText: String(count),
      });
    }
    const cost = count * price;
    return make(ctx, 'priceTiles', {
      promptKey: Q('tilesCost'),
      promptValues: { w: num(w), h: num(h), s: side, p: price },
      poly: figure,
      response: answer(cost),
      explanationKey: X('tilesCost'),
      explanationValues: { nx, ny, count, p: price, cost },
      steps: [display(`${nx} × ${ny} = ${count}`), display(`${count} × ${price} = ${cost}`)],
      traps: traps(cost, [
        [count, T('forgotPrice')],
        [(nx + ny) * price, T('tilesAlongTwoWalls')],
        [Number(num(roomArea)) * price, T('priceAsPerMetre')],
      ]),
      answerText: String(cost),
    });
  });
}

function priceBorder(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 4, 9);
    const b = ri(random, 3, a);
    const inner = [a - 1, b - 1] as const;
    const side = pick(random, [cm(25), cm(50), cm(20)]);
    const tilesAlong = [div(rat(inner[0]), side), div(rat(inner[1]), side)];
    if (!tilesAlong.every(whole)) throw new Error('tiles do not fit the inner rectangle');
    const count = tilesAlong[0].n * tilesAlong[1].n;
    const price = pick(random, PRICES);
    const asksBorder = chance(random, 0.35);
    const outerArea = a * b;
    const innerArea = inner[0] * inner[1];
    if (asksBorder) {
      const value = outerArea - innerArea;
      return make(ctx, 'priceBorder', {
        promptKey: Q('borderArea'),
        promptValues: { a, b },
        response: answer(value),
        explanationKey: X('borderArea'),
        explanationValues: { a, b, ia: inner[0], ib: inner[1], outer: outerArea, inner: innerArea, value },
        steps: [display(`${a} × ${b} − ${inner[0]} × ${inner[1]} = ${value}`)],
        traps: traps(value, [
          [innerArea, T('innerOnly')],
          [a + b, T('forgotCorners')],
          [2 * (a + b), T('perimeterForBorder')],
        ]),
        answerText: String(value),
      });
    }
    const cost = count * price;
    const wholeRoomTiles = div(rat(outerArea), times(side, side));
    return make(ctx, 'priceBorder', {
      promptKey: Q('borderCost'),
      promptValues: { a, b, s: Number(num(side)), p: price },
      response: answer(cost),
      explanationKey: X('borderCost'),
      explanationValues: { ia: inner[0], ib: inner[1], na: tilesAlong[0].n, nb: tilesAlong[1].n, count, p: price, cost },
      steps: [display(`${inner[0]} ÷ ${num(side)} = ${tilesAlong[0].n}`), display(`${inner[1]} ÷ ${num(side)} = ${tilesAlong[1].n}`), display(`${tilesAlong[0].n} × ${tilesAlong[1].n} × ${price} = ${cost}`)],
      traps: traps(cost, [
        [wholeRoomTiles.n * price, T('wholeRoom')],
        [count, T('forgotPrice')],
        [innerArea * price, T('priceAsPerMetre')],
      ]),
      answerText: String(cost),
    });
  });
}

// --- wall and fence --------------------------------------------------------------------------------------------------------

const WINDOWS: [number, number][] = [
  [1, 1],
  [1.5, 1],
  [2, 1],
  [1.5, 1.5],
  [2, 1.5],
];
const DOORS: [number, number][] = [
  [1, 2],
  [1, 2.5],
];

function priceArea(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const w = ri(random, 4, 9);
    const h = pick(random, [2, 2.5, 3, 3.5]);
    const withCut = chance(random, ctx.difficulty === 'basic' ? 0.3 : 0.8);
    const price = pick(random, PRICES);
    const wall = times(rat(w), cm(h * 100));
    if (!withCut) {
      const cost = wholeCost(times(wall, rat(price)));
      return make(ctx, 'priceArea', {
        promptKey: Q('paintWall'),
        promptValues: { w, h: String(h), p: price },
        response: answer(cost),
        explanationKey: X('paintWall'),
        explanationValues: { w, h: String(h), area: num(wall), p: price, cost: num(cost) },
        steps: [display(`${w} × ${h} = ${num(wall)}`), display(`${num(wall)} × ${price} = ${num(cost)}`)],
        traps: traps(cost, [
          [wall, T('forgotPrice')],
          [2 * (w + h) * price, T('perimeterForArea')],
          [(w + h) * price, T('addedSides')],
        ]),
        answerText: num(cost),
      });
    }
    const isDoor = chance(random, 0.4);
    const [a, b] = pick(random, isDoor ? DOORS : WINDOWS);
    const hole = times(cm(a * 100), cm(b * 100));
    const painted = sub(wall, hole);
    const cost = wholeCost(times(painted, rat(price)));
    return make(ctx, 'priceArea', {
      promptKey: Q('paintWithHole'),
      promptValues: { w, h: String(h), p: price },
      promptRefs: { hole: { key: Q(isDoor ? 'door' : 'window'), values: { a: String(a), b: String(b) } } },
      response: answer(cost),
      explanationKey: X('paintWithHole'),
      explanationValues: { w, h: String(h), a: String(a), b: String(b), wall: num(wall), hole: num(hole), painted: num(painted), p: price, cost: num(cost) },
      steps: [display(`${w} × ${h} − ${a} × ${b} = ${num(painted)}`), display(`${num(painted)} × ${price} = ${num(cost)}`)],
      traps: traps(cost, [
        [times(wall, rat(price)), T('forgotHole')],
        [times(hole, rat(price)), T('onlyHole')],
        [times(add(wall, hole), rat(price)), T('addedHole')],
        [painted, T('forgotPrice')],
      ]),
      answerText: num(cost),
    });
  });
}

function priceFence(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 6, 20);
    const b = ri(random, 4, a - 1);
    const price = pick(random, [10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50]);
    const gate = pick(random, [0, 0, 1, 1.5, 2, 2.5, 3]);
    const perimeter = 2 * (a + b);
    const fenced = rat(Math.round((perimeter - gate) * 100), 100);
    const cost = wholeCost(times(fenced, rat(price)));
    const figure = roomFigure(random, a, b);
    if (gate === 0) {
      return make(ctx, 'priceFence', {
        promptKey: Q('fenceAll'),
        promptValues: { a, b, p: price },
        poly: figure,
        response: answer(cost),
        explanationKey: X('fenceAll'),
        explanationValues: { a, b, perimeter, p: price, cost: num(cost) },
        steps: [display(`2 × (${a} + ${b}) = ${perimeter}`), display(`${perimeter} × ${price} = ${num(cost)}`)],
        traps: traps(cost, [
          [a * b * price, T('areaForPerimeter')],
          [(a + b) * price, T('halfPerimeter')],
          [perimeter, T('forgotPrice')],
        ]),
        answerText: num(cost),
      });
    }
    return make(ctx, 'priceFence', {
      promptKey: Q('fenceGate'),
      promptValues: { a, b, g: String(gate), p: price },
      poly: figure,
      response: answer(cost),
      explanationKey: X('fenceGate'),
      explanationValues: { a, b, perimeter, g: String(gate), fenced: num(fenced), p: price, cost: num(cost) },
      steps: [display(`2 × (${a} + ${b}) = ${perimeter}`), display(`${perimeter} − ${gate} = ${num(fenced)}`), display(`${num(fenced)} × ${price} = ${num(cost)}`)],
      traps: traps(cost, [
        [perimeter * price, T('forgotGate')],
        [a * b * price, T('areaForPerimeter')],
        [fenced, T('forgotPrice')],
        [(perimeter + gate) * price, T('addedGate')],
      ]),
      answerText: num(cost),
    });
  });
}

// --- path and offers ----------------------------------------------------------------------------------------------------------

const PATH_TILES: [number, number][] = [
  [120, 60],
  [60, 30],
  [50, 25],
  [80, 40],
  [100, 50],
];

function pricePath(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 4, 12);
    const b = ri(random, 3, 9);
    const p = pick(random, [cm(50), cm(100), cm(150)]);
    const [t1, t2] = pick(random, PATH_TILES);
    const tile = times(cm(t1), cm(t2));
    const outer = times(add(rat(a), mul(rat(2), p)), add(rat(b), mul(rat(2), p)));
    const lawn = rat(a * b);
    const path = sub(outer, lawn);
    const count = div(path, tile);
    if (!whole(count)) throw new Error('tiles do not fill the path exactly');
    const price = pick(random, [8, 10, 12, 15, 20, 25, 30]);
    const asksCost = ctx.difficulty === 'advanced' && chance(random, 0.5);
    const corners = times(rat(4), p, p);
    const withoutCorners = sub(path, corners);
    const values = { a, b, p: num(p), t1, t2, path: num(path), tile: num(tile), count: count.n, outer: num(outer), lawn: a * b };
    const wrong = [
      [path, T('areaNotTiles')],
      [div(withoutCorners, tile), T('forgotCornersTiles')],
      [div(outer, tile), T('wholeOuterTiles')],
      [div(path, cm(t1)), T('dividedByLength')],
    ] as [Rational, string][];
    if (!asksCost) {
      return make(ctx, 'pricePath', {
        promptKey: Q('pathCount'),
        promptValues: { a, b, p: num(p), t1, t2 },
        response: answer(count),
        explanationKey: X('pathCount'),
        explanationValues: values,
        steps: [display(`${num(outer)} − ${a * b} = ${num(path)}`), display(`${num(path)} ÷ ${num(tile)} = ${count.n}`)],
        traps: traps(count, wrong),
        answerText: String(count.n),
      });
    }
    const cost = count.n * price;
    return make(ctx, 'pricePath', {
      promptKey: Q('pathCost'),
      promptValues: { a, b, p: num(p), t1, t2, price },
      response: answer(cost),
      explanationKey: X('pathCost'),
      explanationValues: { ...values, price, cost },
      steps: [display(`${num(path)} ÷ ${num(tile)} = ${count.n}`), display(`${count.n} × ${price} = ${cost}`)],
      traps: traps(cost, [
        [count.n, T('forgotPrice')],
        [Number(num(div(withoutCorners, tile))) * price, T('forgotCornersTiles')],
        [Number(num(div(outer, tile))) * price, T('wholeOuterTiles')],
        [Number(num(path)) * price, T('priceAsPerMetre')],
      ]),
      answerText: String(cost),
    });
  });
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const OFFER_SIDES: [number, number][] = [
  [20, 40],
  [25, 50],
  [30, 40],
  [40, 60],
  [20, 50],
  [30, 60],
];

/** Two shops sell square tiles of different sides and prices; the room takes both exactly. The question asks how much one offer saves. */
function priceCompare(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [first, second] = pick(random, OFFER_SIDES);
    const [s1, s2] = chance(random) ? [first, second] : [second, first];
    const lcm = (s1 * s2) / gcd(s1, s2);
    const kx = ri(random, 1, Math.max(1, Math.floor(600 / lcm)));
    const ky = ri(random, 1, Math.max(1, Math.floor(400 / lcm)));
    const wCm = kx * lcm;
    const hCm = ky * lcm;
    if (wCm * hCm < 40_000) throw new Error('room too small to compare');
    const count1 = (wCm / s1) * (hCm / s1);
    const count2 = (wCm / s2) * (hCm / s2);
    const p1 = pick(random, PRICES);
    const p2 = pick(random, PRICES);
    const cost1 = count1 * p1;
    const cost2 = count2 * p2;
    if (cost1 === cost2) throw new Error('equal offers');
    const diff = Math.abs(cost1 - cost2);
    const w = cm(wCm);
    const h = cm(hCm);
    const figure = roomFigure(random, w, h);
    return comparison(ctx, make, { w, h, s1, s2, p1, p2, count1, count2, cost1, cost2, diff, figure });
  });
}

interface Offers {
  w: Rational;
  h: Rational;
  s1: number;
  s2: number;
  p1: number;
  p2: number;
  count1: number;
  count2: number;
  cost1: number;
  cost2: number;
  diff: number;
  figure: ReturnType<typeof roomFigure>;
}

function comparison(ctx: Ctx, make: ReturnType<typeof makeFor>, { w, h, s1, s2, p1, p2, count1, count2, cost1, cost2, diff, figure }: Offers): SignedQuestion {
  return make(ctx, 'priceCompare', {
    promptKey: Q('compareOffers'),
    promptValues: { w: num(w), h: num(h), s1, p1, s2, p2 },
    poly: figure,
    response: answer(diff),
    explanationKey: X('compareOffers'),
    explanationValues: { c1: count1, c2: count2, p1, p2, cost1, cost2, diff },
    steps: [display(`${count1} × ${p1} = ${cost1}`), display(`${count2} × ${p2} = ${cost2}`), display(`${Math.max(cost1, cost2)} − ${Math.min(cost1, cost2)} = ${diff}`)],
    traps: traps(diff, [
      [Math.abs(p1 - p2), T('priceGapOnly')],
      [Math.abs(count1 - count2), T('countGapOnly')],
      [Math.abs(cost1 - cost2) / 2, T('halfGap')],
      [Math.max(cost1, cost2), T('oneOfferOnly')],
    ]),
    answerText: String(diff),
  });
}

// --- a triangular bed ----------------------------------------------------------------------------------------------------------

function priceTriangle(ctx: Ctx, make: ReturnType<typeof makeFor>): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 3, 12);
    const b = ri(random, 2, 10);
    const price = pick(random, PRICES);
    const triArea = rat(a * b, 2);
    const cost = wholeCost(times(triArea, rat(price)));
    const [A, B, C] = vertexNames(random, 3);
    const figure = figureOf(
      random,
      { [A]: [0, 0], [B]: [a, 0], [C]: [0, b] },
      {
        outline: [A, B, C],
        sides: [given(A, B, a), given(A, C, b)],
        angles: [rightAt(A, B, C)],
        measures: [area('given', triArea, [[A, B, C]])],
        summary: SUMMARY('rightTriangle'),
      },
      { turn: chance(random, 0.3) ? 90 : false, mirror: false },
    );
    return make(ctx, 'priceTriangle', {
      promptKey: Q('triangleBed'),
      promptValues: { name: `${A}${B}${C}`, a, b, p: price, right: A },
      poly: figure,
      response: answer(cost),
      explanationKey: X('triangleBed'),
      explanationValues: { a, b, area: num(triArea), p: price, cost: num(cost) },
      steps: [display(`${a} × ${b} ÷ 2 = ${num(triArea)}`), display(`${num(triArea)} × ${price} = ${num(cost)}`)],
      traps: traps(cost, [
        [a * b * price, T('forgotHalf')],
        [triArea, T('forgotPrice')],
        [(a + b) * price, T('addedLegs')],
      ]),
      answerText: num(cost),
    });
  });
}

export type CostBuilders = Record<string, (ctx: Ctx) => SignedQuestion>;

/** The cost families of the rectangle unit. */
export function rectCostBuilders(unit: ReturnType<typeof makeFor>): CostBuilders {
  return {
    priceTiles: (ctx) => priceTiles(ctx, unit),
    priceArea: (ctx) => priceArea(ctx, unit),
    priceFence: (ctx) => priceFence(ctx, unit),
    priceBorder: (ctx) => priceBorder(ctx, unit),
    pricePath: (ctx) => pricePath(ctx, unit),
    priceCompare: (ctx) => priceCompare(ctx, unit),
  };
}

export const triangleCostBuilder = (unit: ReturnType<typeof makeFor>) => (ctx: Ctx): SignedQuestion => priceTriangle(ctx, unit);


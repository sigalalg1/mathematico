/**
 * Water in a cuboid tank (textbook ch. 34, section D: pouring water in, the
 * height of the water, the water rising when a stone is dropped in, litres and
 * the cubic decimetre). The water fills a cuboid whose base is the base of the
 * tank, so volume = base area x height of the water; a litre is a cubic
 * decimetre (1000 cm³). Every figure is drawn from the model with the water at
 * the stated level, every answer is a whole number or a short decimal computed
 * from the construction, and every wrong answer is a known slip (the volume
 * instead of the height, the rise without the old level, a unit not converted).
 */
import { rat, type Rational } from '../rational';
import { display } from '../exprTree';
import type { SignedQuestion } from '../question';
import { PITCHES, YAWS, type SolidFigure, type Vec } from '../solids/solidModel';
import { K, answer, boxFigure, chance, givenLabel, num, oneEdgePerAxis, pick, ri, sound, traps, type Ctx, type makeFor as MakeFor } from './solidKit';

const Q = (name: string): string => K(`water.q.${name}`);
const X = (name: string): string => K(`water.x.${name}`);
const T = (name: string): string => K(`water.trap.${name}`);

export const WATER_SKILLS: Record<string, string> = {
  levelFromVolume: 'Water poured into a cuboid tank: the height of the water from the volume and the base, and the volume from the height',
  levelLitres: 'Litres and the level: 1 litre = 1 dm³ = 1000 cm³, with the dimensions in dm or in cm',
  dm3Convert: 'The cubic decimetre: cm³ to dm³ (divide by 1000) and dm³ to litres, not by 10 or 100',
  displacement: 'A solid dropped into water: the volume it takes up equals the water volume added by the rise of the level',
  pourBetween: 'Pouring water from one tank into another: the same volume of water, a new base and so a new height',
  fillRate: 'A tap filling a tank at litres per minute: the level after some minutes, or the minutes to reach a level',
};

type Maker = ReturnType<typeof MakeFor>;

/** Heights and edges in a drawing must not be so different that the picture is clamped (the water would not sit at its true level). */
const mild = (dims: Vec): boolean => Math.min(...dims) / Math.max(...dims) >= 0.4;

interface Water {
  fraction: number;
  was?: number;
  object?: boolean;
}

/** A tank (open at the top, seen from above), its three dimensions labelled, with water at the stated level. */
function tank(random: () => number, dims: Vec, water: Water): SolidFigure {
  if (!mild(dims)) throw new Error('tank proportions are too different to draw');
  const figure = boxFigure(random, dims, {
    labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)),
    view: { yaw: pick(random, YAWS), pitch: PITCHES[0] },
    open: true,
    summary: K('water.summary.tank'),
  });
  if (figure.kind !== 'box') throw new Error('a box is expected');
  return { ...figure, water };
}

const BASES = [10, 20, 25, 30, 40, 50];

// --- water poured into a tank ---------------------------------------------------------------------------------------

function levelFromVolume(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = pick(random, BASES);
    const b = pick(random, BASES);
    const c = pick(random, [20, 30, 40, 50, 60]);
    const h = ri(random, 4, c - 4);
    const dims: Vec = [a, b, c];
    const volume = a * b * h;
    const dm = a * b;
    const figure = tank(random, dims, { fraction: h / c });
    if (chance(random, 0.6)) {
      return make(ctx, 'levelFromVolume', {
        promptKey: Q('level'),
        promptValues: { a, b, c, V: volume },
        solid: { ...figure, water: undefined } as SolidFigure,
        response: answer(h),
        explanationKey: X('level'),
        explanationValues: { a, b, base: dm, V: volume, h },
        steps: [display(`${a} × ${b} = ${dm}`), display(`${volume} ÷ ${dm} = ${h}`)],
        traps: traps(h, [
          [volume / a, T('dividedByOneSide')],
          [volume - dm, T('subtractedBase')],
          [volume / (2 * (a + b)), T('dividedByPerimeter')],
          [volume / (a * b * c), T('fractionOfTank')],
        ]),
        answerText: num(h),
      });
    }
    return make(ctx, 'levelFromVolume', {
      promptKey: Q('volume'),
      promptValues: { a, b, c, h },
      solid: figure,
      response: answer(volume),
      explanationKey: X('volume'),
      explanationValues: { a, b, h, base: dm, V: volume },
      steps: [display(`${a} × ${b} × ${h} = ${volume}`)],
      traps: traps(volume, [
        [a * b * c, T('wholeTank')],
        [dm, T('baseOnly')],
        [(a + b) * h, T('addedBase')],
        [h, T('heightOnly')],
      ]),
      answerText: num(volume),
    });
  });
}

function levelLitres(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['litresToLevelDm', 'levelToLitres', 'litresToLevelCm'] as const);
    if (variant === 'litresToLevelCm') {
      const a = pick(random, BASES);
      const b = pick(random, BASES);
      const c = pick(random, [30, 40, 50, 60]);
      const h = ri(random, 4, c - 4);
      if ((a * b * h) % 1000 !== 0) throw new Error('litres must be whole');
      const litres = (a * b * h) / 1000;
      const figure = tank(random, [a, b, c], { fraction: h / c });
      return make(ctx, 'levelLitres', {
        promptKey: Q('litresToLevelCm'),
        promptValues: { a, b, c, L: litres },
        solid: { ...figure, water: undefined } as SolidFigure,
        response: answer(h),
        explanationKey: X('litresToLevelCm'),
        explanationValues: { a, b, base: a * b, L: litres, V: litres * 1000, h },
        steps: [display(`${litres} × 1000 = ${litres * 1000}`), display(`${a} × ${b} = ${a * b}`), display(`${litres * 1000} ÷ ${a * b} = ${h}`)],
        traps: traps(h, [
          [litres / (a * b), T('forgotLitreConversion')],
          [(litres * 100) / (a * b), T('litreAsHundred')],
          [litres * 1000, T('volumeNotHeight')],
          [litres / 1000, T('dividedLitresAgain')],
        ]),
        answerText: num(h),
      });
    }
    const a = ri(random, 2, 8);
    const b = ri(random, 2, 8);
    const c = ri(random, 3, 10);
    const h = ri(random, 1, c - 1);
    const litres = a * b * h;
    const figure = tank(random, [a, b, c], { fraction: h / c });
    if (variant === 'levelToLitres') {
      return make(ctx, 'levelLitres', {
        promptKey: Q('levelToLitres'),
        promptValues: { a, b, c, h },
        solid: figure,
        response: answer(litres),
        explanationKey: X('levelToLitres'),
        explanationValues: { a, b, h, V: litres },
        steps: [display(`${a} × ${b} × ${h} = ${litres}`)],
        traps: traps(litres, [
          [a * b * c, T('wholeTankLitres')],
          [litres * 1000, T('multipliedByThousand')],
          [litres / 10, T('dividedByTen')],
          [a * b, T('baseOnly')],
        ]),
        answerText: num(litres),
      });
    }
    return make(ctx, 'levelLitres', {
      promptKey: Q('litresToLevelDm'),
      promptValues: { a, b, c, L: litres },
      solid: { ...figure, water: undefined } as SolidFigure,
      response: answer(h),
      explanationKey: X('litresToLevelDm'),
      explanationValues: { a, b, base: a * b, L: litres, h },
      steps: [display(`${a} × ${b} = ${a * b}`), display(`${litres} ÷ ${a * b} = ${h}`)],
      traps: traps(h, [
        [litres / a, T('dividedByOneSide')],
        [litres / (a + b), T('dividedByHalfPerimeter')],
        [litres - a * b, T('subtractedBase')],
        [litres * 1000, T('multipliedByThousand')],
      ]),
      answerText: num(h),
    });
  });
}

function dm3Convert(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['cmToDm3', 'dm3ToCm3', 'dmToLitres', 'dm3FromCmLitres'] as const);
    if (variant === 'cmToDm3' || variant === 'dm3FromCmLitres') {
      const dims: Vec = [10 * ri(random, 2, 6), 10 * ri(random, 2, 6), 10 * ri(random, 2, 6)];
      if (!mild(dims)) throw new Error('too thin to draw');
      const cm3 = dims[0] * dims[1] * dims[2];
      const dm3 = cm3 / 1000;
      const figure = boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) });
      const litres = variant === 'dm3FromCmLitres';
      return make(ctx, 'dm3Convert', {
        promptKey: Q(litres ? 'cmToLitres' : 'cmToDm3'),
        promptValues: { a: dims[0], b: dims[1], c: dims[2] },
        solid: figure,
        response: answer(dm3),
        explanationKey: X(litres ? 'cmToLitres' : 'cmToDm3'),
        explanationValues: { a: dims[0], b: dims[1], c: dims[2], V: cm3, value: dm3, da: dims[0] / 10, db: dims[1] / 10, dc: dims[2] / 10 },
        steps: [display(`${dims[0]} × ${dims[1]} × ${dims[2]} = ${cm3}`), display(`${cm3} ÷ 1000 = ${dm3}`)],
        traps: traps(dm3, [
          [cm3, T('notConverted')],
          [cm3 / 100, T('dividedByHundred')],
          [cm3 / 10, T('dividedByTen')],
          [cm3 / 1_000_000, T('dividedByMillion')],
        ]),
        answerText: num(dm3),
      });
    }
    const dims: Vec = [ri(random, 2, 9), ri(random, 2, 9), ri(random, 2, 9)];
    if (!mild(dims)) throw new Error('too thin to draw');
    const dm3 = dims[0] * dims[1] * dims[2];
    const figure = boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) });
    if (variant === 'dmToLitres') {
      return make(ctx, 'dm3Convert', {
        promptKey: Q('dmToLitres'),
        promptValues: { a: dims[0], b: dims[1], c: dims[2] },
        solid: figure,
        response: answer(dm3),
        explanationKey: X('dmToLitres'),
        explanationValues: { a: dims[0], b: dims[1], c: dims[2], V: dm3 },
        steps: [display(`${dims[0]} × ${dims[1]} × ${dims[2]} = ${dm3}`)],
        traps: traps(dm3, [
          [dm3 * 1000, T('multipliedByThousand')],
          [dm3 / 10, T('dividedByTen')],
          [dims[0] * dims[1], T('baseOnly')],
        ]),
        answerText: num(dm3),
      });
    }
    const cm3 = dm3 * 1000;
    return make(ctx, 'dm3Convert', {
      promptKey: Q('dm3ToCm3'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2] },
      solid: figure,
      response: answer(cm3),
      explanationKey: X('dm3ToCm3'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2], V: dm3, value: cm3 },
      steps: [display(`${dims[0]} × ${dims[1]} × ${dims[2]} = ${dm3}`), display(`${dm3} × 1000 = ${cm3}`)],
      traps: traps(cm3, [
        [dm3, T('notConverted')],
        [dm3 * 100, T('multipliedByHundred')],
        [dm3 * 10, T('multipliedByTen')],
        [dm3 * 1_000_000, T('multipliedByMillion')],
      ]),
      answerText: num(cm3),
    });
  });
}

// --- a solid dropped into the water -------------------------------------------------------------------------------------

const FRACTIONS: [Rational, string][] = [
  [rat(1, 4), 'quarter'],
  [rat(1, 3), 'third'],
  [rat(1, 2), 'half'],
  [rat(2, 3), 'twoThirds'],
  [rat(3, 4), 'threeQuarters'],
];

const isWhole = (value: Rational): boolean => value.d === 1;

function displacement(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['cubeFractions', 'stoneVolume', 'stoneRise'] as const);
    if (variant === 'cubeFractions') {
      const e = pick(random, [4, 6, 8, 12]);
      const [[f1, k1], [f2, k2]] = (() => {
        const first = pick(random, FRACTIONS);
        const second = pick(random, FRACTIONS);
        return first[0].n * second[0].d < second[0].n * first[0].d ? [first, second] : [second, first];
      })();
      const total = e * e * e;
      const before = rat(total * f1.n, f1.d);
      const after = rat(total * f2.n, f2.d);
      if (!isWhole(before) || !isWhole(after) || f1.n * f2.d === f2.n * f1.d) throw new Error('the water volumes are not whole');
      const stone = after.n - before.n;
      const figure = tank(random, [e, e, e], { fraction: f2.n / f2.d, was: f1.n / f1.d, object: true });
      return make(ctx, 'displacement', {
        promptKey: Q('cubeFractions'),
        promptValues: { e },
        promptRefs: { from: { key: K(`water.fraction.${k1}`) }, to: { key: K(`water.fraction.${k2}`) } },
        solid: figure,
        response: answer(stone),
        explanationKey: X('cubeFractions'),
        explanationValues: { e, V: total, before: before.n, after: after.n, stone },
        steps: [display(`${e} × ${e} × ${e} = ${total}`), display(`${after.n} − ${before.n} = ${stone}`)],
        traps: traps(stone, [
          [after.n, T('waterAfter')],
          [before.n, T('waterBefore')],
          [total, T('wholeTank')],
          [(e * (f2.n * f1.d - f1.n * f2.d)) / (f1.d * f2.d), T('riseNotVolume')],
        ]),
        answerText: String(stone),
      });
    }
    const a = pick(random, [10, 20, 25, 30, 40]);
    const b = pick(random, [10, 20, 25, 30, 40]);
    const c = pick(random, [30, 40, 50, 60]);
    const h1 = ri(random, 4, c - 12);
    const rise = ri(random, 2, 10);
    const h2 = h1 + rise;
    if (h2 > c - 2) throw new Error('the water would reach the rim');
    const stone = a * b * rise;
    const figure = tank(random, [a, b, c], { fraction: h2 / c, was: h1 / c, object: true });
    if (variant === 'stoneVolume') {
      return make(ctx, 'displacement', {
        promptKey: Q('stoneVolume'),
        promptValues: { a, b, c, h1, h2 },
        solid: figure,
        response: answer(stone),
        explanationKey: X('stoneVolume'),
        explanationValues: { a, b, base: a * b, h1, h2, rise, stone },
        steps: [display(`${h2} − ${h1} = ${rise}`), display(`${a} × ${b} × ${rise} = ${stone}`)],
        traps: traps(stone, [
          [rise, T('riseNotVolume')],
          [a * b * h2, T('waterAfter')],
          [a * b * h1, T('waterBefore')],
          [a * b * (h1 + h2), T('addedLevels')],
        ]),
        answerText: String(stone),
      });
    }
    return make(ctx, 'displacement', {
      promptKey: Q('stoneRise'),
      promptValues: { a, b, c, h1, V: stone },
      solid: figure,
      response: answer(h2),
      explanationKey: X('stoneRise'),
      explanationValues: { a, b, base: a * b, h1, V: stone, rise, h2 },
      steps: [display(`${a} × ${b} = ${a * b}`), display(`${stone} ÷ ${a * b} = ${rise}`), display(`${h1} + ${rise} = ${h2}`)],
      traps: traps(h2, [
        [rise, T('riseOnly')],
        [stone / a + h1, T('dividedByOneSide')],
        [stone / (a + b) + h1, T('dividedByHalfPerimeter')],
        [stone, T('volumeNotHeight')],
      ]),
      answerText: String(h2),
    });
  });
}

// --- from one tank to another ---------------------------------------------------------------------------------------------

function pourBetween(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const first: Vec = [pick(random, [10, 20, 30, 40]), pick(random, [10, 20, 25]), pick(random, [20, 30, 40])];
    const vFirst = first[0] * first[1] * first[2];
    const base2: [number, number] = [pick(random, [10, 20, 25, 40, 50]), pick(random, [20, 25, 40, 50])];
    const area2 = base2[0] * base2[1];
    const second: Vec = [base2[0], base2[1], pick(random, [20, 30, 40, 50, 60])];
    if (!mild(first) || !mild(second)) throw new Error('proportions');
    const figure = tank(random, first, { fraction: 1 });
    const remaining = chance(random, 0.4);
    if (!remaining) {
      if (vFirst % area2 !== 0) throw new Error('the level is not whole');
      const h = vFirst / area2;
      if (h > second[2] - 2 || h < 2) throw new Error('the water would overflow or hardly show');
      return make(ctx, 'pourBetween', {
        promptKey: Q('pourLevel'),
        promptValues: { a1: first[0], b1: first[1], c1: first[2], a2: base2[0], b2: base2[1], c2: second[2] },
        solid: figure,
        response: answer(h),
        explanationKey: X('pourLevel'),
        explanationValues: { V: vFirst, base: area2, h },
        steps: [display(`${first[0]} × ${first[1]} × ${first[2]} = ${vFirst}`), display(`${base2[0]} × ${base2[1]} = ${area2}`), display(`${vFirst} ÷ ${area2} = ${h}`)],
        traps: traps(h, [
          [first[2], T('sameHeight')],
          [vFirst, T('volumeNotHeight')],
          [vFirst / base2[0], T('dividedByOneSide')],
          [area2 / first[0] / first[1], T('baseRatio')],
        ]),
        answerText: String(h),
      });
    }
    // The second tank is smaller than the water: the first is poured until the second is full; what is left in the first?
    const vSecond = area2 * second[2];
    if (vSecond >= vFirst) throw new Error('the second tank holds it all');
    const left = vFirst - vSecond;
    return make(ctx, 'pourBetween', {
      promptKey: Q('pourRemaining'),
      promptValues: { a1: first[0], b1: first[1], c1: first[2], a2: base2[0], b2: base2[1], c2: second[2] },
      solid: figure,
      response: answer(left),
      explanationKey: X('pourRemaining'),
      explanationValues: { V1: vFirst, V2: vSecond, left },
      steps: [display(`${first[0]} × ${first[1]} × ${first[2]} = ${vFirst}`), display(`${base2[0]} × ${base2[1]} × ${second[2]} = ${vSecond}`), display(`${vFirst} − ${vSecond} = ${left}`)],
      traps: traps(left, [
        [vSecond, T('poured')],
        [vFirst, T('allWater')],
        [vFirst + vSecond, T('addedVolumes')],
        [first[2] - second[2], T('heightDifference')],
      ]),
      answerText: String(left),
    });
  });
}

// --- a tap -------------------------------------------------------------------------------------------------------------------

function fillRate(ctx: Ctx, make: Maker): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 3, 8);
    const b = ri(random, 3, 8);
    const c = ri(random, 6, 12);
    const base = a * b;
    const rate = pick(random, [5, 10, 12, 15, 20, 24, 30, 40]);
    const figureHeight = (h: number) => tank(random, [a, b, c], { fraction: h / c });
    const askMinutes = chance(random);
    if (askMinutes) {
      const h = ri(random, 2, c - 1);
      const volume = base * h;
      if (volume % rate !== 0) throw new Error('the minutes are not whole');
      const minutes = volume / rate;
      if (minutes < 2 || minutes > 30) throw new Error('minutes out of range');
      return make(ctx, 'fillRate', {
        promptKey: Q('rateMinutes'),
        promptValues: { a, b, c, h, r: rate },
        solid: figureHeight(h),
        response: answer(minutes),
        explanationKey: X('rateMinutes'),
        explanationValues: { a, b, h, V: volume, r: rate, minutes },
        steps: [display(`${a} × ${b} × ${h} = ${volume}`), display(`${volume} ÷ ${rate} = ${minutes}`)],
        traps: traps(minutes, [
          [volume, T('volumeNotMinutes')],
          [h / rate, T('heightOverRate')],
          [(a * b * c) / rate, T('wholeTankMinutes')],
          [volume * rate, T('multipliedByRate')],
        ]),
        answerText: String(minutes),
      });
    }
    const minutes = ri(random, 2, 12);
    const poured = rate * minutes;
    if (poured % base !== 0) throw new Error('the level is not whole');
    const h = poured / base;
    if (h < 1 || h > c - 1) throw new Error('level out of range');
    return make(ctx, 'fillRate', {
      promptKey: Q('rateLevel'),
      promptValues: { a, b, c, t: minutes, r: rate },
      solid: { ...figureHeight(h), water: undefined } as SolidFigure,
      response: answer(h),
      explanationKey: X('rateLevel'),
      explanationValues: { a, b, base, t: minutes, r: rate, V: poured, h },
      steps: [display(`${rate} × ${minutes} = ${poured}`), display(`${a} × ${b} = ${base}`), display(`${poured} ÷ ${base} = ${h}`)],
      traps: traps(h, [
        [poured, T('volumeNotHeight')],
        [poured / a, T('dividedByOneSide')],
        [rate / base, T('oneMinuteOnly')],
        [rate * minutes * base, T('multipliedByBase')],
      ]),
      answerText: String(h),
    });
  });
}

export const waterBuilders = (make: Maker): Record<string, (ctx: Ctx) => SignedQuestion> => ({
  levelFromVolume: (ctx) => levelFromVolume(ctx, make),
  levelLitres: (ctx) => levelLitres(ctx, make),
  dm3Convert: (ctx) => dm3Convert(ctx, make),
  displacement: (ctx) => displacement(ctx, make),
  pourBetween: (ctx) => pourBetween(ctx, make),
  fillRate: (ctx) => fillRate(ctx, make),
});

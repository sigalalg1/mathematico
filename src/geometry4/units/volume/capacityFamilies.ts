/**
 * Units of volume and capacity (G4G-08, U01-U16): 10 cm = 1 dm, 1 dm³ = 1000 cm³ (ten rows, ten columns, ten layers), 1 dm³ = 1 L,
 * 1 cm³ = 1 mL, 1000 mL = 1 L, drink cartons and cups, combining bottles (a shortfall, the smallest bottle to add, with or
 * without extra allowed), the cubic metre and the floor area times the height, 1 m³ = 1000 dm³ = 1000 L = 1,000,000 cm³,
 * pools and tanks, a sensible unit for everyday things, soil bags and aquariums. Quantities are exact and a conversion
 * between different kinds of unit is refused (`src/geometry/solids/units.ts`); real-world sizes are approximate and are
 * labelled so. Every answer is computed from the engine, never from a stored number.
 */
import type { ChoiceOption, Geo4Family } from '../../question';
import {
  CM_CUBES_IN_DM_CUBE,
  UNITS,
  boxVolume,
  boxVolumeIn,
  convert,
  convertWhole,
  dimensionOf,
  matchesBox,
  sameBox,
  boxesOfVolume,
  type Dimension,
  type UnitId,
  type Vec,
} from '../../../geometry/solids';
import { formatRational, rat } from '../../../signedNumbers/rational';
import { lengthLabel, randomDims, solidOf } from '../cuboids/common';
import { choiceQuestion, dimsQuestion, dimsText, int, kc, multiQuestion, numQuestion, pick, shuffled, unitText, unitKey, YES_NO, type Rand } from './common';

const labelsOf = (r: Rand, dims: Vec) => [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims));

/** Litres or kilograms as a decimal from the exact rational ("1.5", never a float). */
const decimal = (value: number, from: UnitId, to: UnitId): string => formatRational(convert(rat(value), from, to), 'decimal');
const whole = (value: number, from: UnitId, to: UnitId): number => {
  const out = convertWhole(value, from, to);
  if (out === null) throw new Error(`${value} ${from} is not a whole number of ${to}`);
  return out;
};
const withCommas = (n: number): string => n.toLocaleString('en-US');

// --- U01-U03: the decimetre cube ---------------------------------------------------------------------------------------------------------------

const dmCube: Geo4Family = {
  family: 'dmCube',
  skill: 'U01-U03: 10 cm = 1 dm, so a cube of 1 dm is ten rows by ten columns by ten layers of cubes of 1 cm: 1000 of them (1 dm³ = 1000 cm³)',
  difficulties: ['basic', 'intermediate'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const side = whole(1, 'dm', 'cm');
    const ask = difficulty === 'basic' ? pick(r, ['row', 'layer', 'layers'] as const) : pick(r, ['total', 'layer', 'total'] as const);
    const answer = ask === 'row' ? side : ask === 'layer' ? side * side : ask === 'layers' ? side : whole(1, 'dm3', 'cm3');
    if (ask === 'total' && answer !== CM_CUBES_IN_DM_CUBE) throw new Error('1 dm3 is 1000 cm3');
    const params = { side, layer: side * side, n: whole(1, 'dm3', 'cm3') };
    return numQuestion({
      id,
      family: 'dmCube',
      difficulty,
      promptKey: kc(`ask.dmCube.${ask}`),
      promptParams: { cm: unitText('cm'), dm: unitText('dm') },
      answer,
      feedbackKey: kc(`fb.dmCube.${ask}`),
      feedbackParams: { ...params, cm: unitText('cm'), dm: unitText('dm'), cm3: unitText('cm3'), dm3: unitText('dm3') },
    });
  },
};

const dm3Cuboids: Geo4Family = {
  family: 'dm3Cuboids',
  skill: 'U03: build boxes of volume 1 dm³ = 1000 cm³ out of edges in cm (the cube 10 × 10 × 10 and many others)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'dims',
  make: ({ random: r, difficulty, id }) => {
    const volume = whole(1, 'dm3', 'cm3');
    const notCube = difficulty !== 'basic';
    const options = boxesOfVolume(volume).filter((b) => b[2] <= 25 && (!notCube || !(b[0] === b[1] && b[1] === b[2])));
    const alt = pick(r, options);
    const params = { v: volume, dm3: unitText('dm3'), cm3: unitText('cm3'), cm: unitText('cm') };
    return dimsQuestion({
      id,
      family: 'dm3Cuboids',
      difficulty,
      promptKey: kc(notCube ? 'ask.dm3Build.notCube' : 'ask.dm3Build.any'),
      promptParams: params,
      max: 25,
      unit: 'cm',
      solution: alt,
      judge: (dims) => {
        const product = boxVolume(dims);
        if (product !== volume) return { correct: false, messageKey: kc('fb.dm3Build.volume'), messageParams: { ...params, dims: dimsText(dims), n: product } };
        if (notCube && dims[0] === dims[1] && dims[1] === dims[2]) return { correct: false, messageKey: kc('fb.dm3Build.cube'), messageParams: { ...params, dims: dimsText(dims) } };
        return { correct: true, messageKey: kc('fb.dm3Build.ok'), messageParams: { ...params, dims: dimsText(dims) } };
      },
      invalid: { messageKey: kc('fb.invalidBox') },
      answerText: dimsText(alt),
    });
  },
};

// --- U04-U07, U14: converting units of volume --------------------------------------------------------------------------------------------------

interface Pair {
  from: UnitId;
  to: UnitId;
  k: [number, number];
}
const PAIRS: Record<'basic' | 'intermediate' | 'advanced', Pair[]> = {
  basic: [
    { from: 'L', to: 'mL', k: [1, 9] },
    { from: 'mL', to: 'L', k: [1, 9] },
    { from: 'dm3', to: 'L', k: [2, 60] },
    { from: 'L', to: 'dm3', k: [2, 60] },
    { from: 'cm3', to: 'mL', k: [5, 90] },
    { from: 'mL', to: 'cm3', k: [5, 90] },
  ],
  intermediate: [
    { from: 'dm3', to: 'cm3', k: [1, 9] },
    { from: 'cm3', to: 'dm3', k: [1, 9] },
    { from: 'L', to: 'mL', k: [2, 40] },
    { from: 'mL', to: 'L', k: [2, 40] },
  ],
  advanced: [
    { from: 'm3', to: 'dm3', k: [1, 9] },
    { from: 'dm3', to: 'm3', k: [1, 9] },
    { from: 'm3', to: 'L', k: [1, 9] },
    { from: 'L', to: 'm3', k: [1, 9] },
    { from: 'dm3', to: 'cm3', k: [10, 90] },
  ],
};

const convertVolume: Geo4Family = {
  family: 'convertVolume',
  skill: 'U04-U07, U14: 1 dm³ = 1 L, 1 cm³ = 1 mL, 1000 mL = 1 L, 1 m³ = 1000 dm³ = 1000 L: convert whole numbers exactly',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const pair = pick(r, PAIRS[difficulty]);
    // the value is chosen so that the answer is a whole number
    const smallToBig = UNITS[pair.from].size < UNITS[pair.to].size;
    const step = smallToBig ? UNITS[pair.to].size / UNITS[pair.from].size : 1;
    const value = int(r, pair.k[0], pair.k[1]) * step;
    const answer = whole(value, pair.from, pair.to);
    const factor = smallToBig ? UNITS[pair.to].size / UNITS[pair.from].size : UNITS[pair.from].size / UNITS[pair.to].size;
    const params = { n: value, a: answer, f: factor, from: unitText(pair.from), to: unitText(pair.to) };
    return numQuestion({
      id,
      family: 'convertVolume',
      difficulty,
      promptKey: kc('ask.convert'),
      promptParams: params,
      answer,
      unit: pair.to,
      feedbackKey: kc(factor === 1 ? 'fb.convert.same' : smallToBig ? 'fb.convert.up' : 'fb.convert.down'),
      feedbackParams: params,
    });
  },
};

const FACTS: { from: UnitId; to: UnitId }[] = [
  { from: 'dm3', to: 'cm3' },
  { from: 'L', to: 'mL' },
  { from: 'm3', to: 'dm3' },
  { from: 'm3', to: 'L' },
  { from: 'm3', to: 'cm3' },
];

const unitFact: Geo4Family = {
  family: 'unitFact',
  skill: 'U02, U06, U14: the facts 1 dm³ = 1000 cm³, 1 L = 1000 mL, 1 m³ = 1000 dm³ = 1000 L and 1 m³ = 1,000,000 cm³',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const { from, to } = pick(r, difficulty === 'advanced' ? FACTS : FACTS.slice(0, difficulty === 'basic' ? 2 : 4));
    const right = whole(1, from, to);
    const wrong = shuffled(r, [10, 100, 1000, 10_000, 100_000, 1_000_000].filter((n) => n !== right)).slice(0, 3);
    const values = shuffled(r, [right, ...wrong]);
    const params = { from: unitText(from), to: unitText(to), n: withCommas(right) };
    return choiceQuestion({
      id,
      family: 'unitFact',
      difficulty,
      promptKey: kc('ask.fact'),
      promptParams: params,
      options: values.map((n) => ({ id: String(n), label: withCommas(n) })),
      correctId: String(right),
      columns: 2,
      answerText: withCommas(right),
      explain: () => ({ messageKey: kc('fb.fact'), messageParams: params }),
    });
  },
};

// --- U11-U13: m² or m³, the kind of unit ----------------------------------------------------------------------------------------------------------

const THINGS: Record<Dimension, string[]> = {
  length: ['edge', 'height'],
  area: ['floor', 'wall'],
  volume: ['pool', 'bottle', 'room'],
  mass: ['bag', 'brick'],
};
const SHOWN: Record<Dimension, UnitId[]> = {
  length: ['cm', 'dm', 'm'],
  area: ['cm2', 'dm2', 'm2'],
  volume: ['cm3', 'dm3', 'm3', 'mL', 'L'],
  mass: ['g', 'kg'],
};

const kindOfUnit: Geo4Family = {
  family: 'kindOfUnit',
  skill: 'U11-U12: a length, an area, a volume and a mass have different units (m, m², m³, kg): pick the unit of the right kind',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dimension = pick(r, difficulty === 'basic' ? (['area', 'volume'] as const) : (['length', 'area', 'volume', 'mass'] as const));
    const thing = pick(r, THINGS[dimension]);
    const right = pick(r, SHOWN[dimension]);
    const others = shuffled(r, (['length', 'area', 'volume', 'mass'] as const).filter((d) => d !== dimension).flatMap((d) => SHOWN[d]));
    // one unit of the same family as the answer for the harder levels (m² against m³ is the heart of U11)
    const near = difficulty === 'basic' ? [] : others.filter((u) => /[23]$/.test(u) && u !== right).slice(0, 1);
    const wrong = [...near, ...others.filter((u) => !near.includes(u))].slice(0, 2);
    const units = shuffled(r, [right, ...wrong]);
    if (units.some((u) => u !== right && dimensionOf(u) === dimension)) throw new Error('a second unit of the right kind');
    return choiceQuestion({
      id,
      family: 'kindOfUnit',
      difficulty,
      promptKey: kc(`ask.kind.${thing}`),
      options: units.map((u) => ({ id: u, labelKey: unitKey(u) })),
      correctId: right,
      columns: 3,
      answerText: right,
      explain: (picked) => ({
        messageKey: kc(picked === null || picked === right ? `fb.kind.ok.${dimension}` : `fb.kind.is.${dimensionOf(picked as UnitId)}`),
        messageParams: { u: unitText(right), p: unitText((picked ?? right) as UnitId) },
      }),
    });
  },
};

// --- U04-U05: cartons ---------------------------------------------------------------------------------------------------------------------------------------

const cartonCapacity: Geo4Family = {
  family: 'cartonCapacity',
  skill: 'U04-U05: the capacity of a drink carton from its measurements: cm³ is mL and 1000 mL is 1 L (dm³ is litres)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    let dims: Vec;
    let ask: 'ml' | 'litres';
    let given: UnitId;
    if (difficulty === 'basic') {
      given = 'cm';
      ask = 'ml';
      dims = randomDims(r, 'distinct', 2, 9);
    } else if (difficulty === 'intermediate') {
      given = 'dm';
      ask = 'litres';
      dims = randomDims(r, pick(r, ['distinct', 'two'] as const), 1, 6);
    } else {
      given = 'cm';
      ask = 'litres';
      // edges in cm whose product is a whole number of litres: 10 × 10 × (20, 30 ...), 20 × 10 × 25 ...
      dims = shuffled(r, pick(r, [[10, 10, 20], [10, 10, 30], [20, 10, 25], [10, 20, 15], [20, 20, 25], [10, 10, 50], [25, 20, 10]])) as Vec;
    }
    const cm3 = boxVolumeIn(dims, given);
    const answer = ask === 'ml' ? whole(cm3, 'cm3', 'mL') : whole(cm3, 'cm3', 'L');
    const params = { dims: dimsText(dims), cm3, n: answer, g: unitText(given) };
    return {
      ...numQuestion({
        id,
        family: 'cartonCapacity',
        difficulty,
        promptKey: kc(`ask.carton.${ask}`),
        promptParams: { dims: dimsText(dims), g: unitText(given) },
        noteKey: kc('note.thinWalls'),
        answer,
        unit: ask === 'ml' ? 'mL' : 'L',
        feedbackKey: kc(given === 'dm' ? 'fb.carton.dm' : `fb.carton.${ask}`),
        feedbackParams: params,
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
    };
  },
};

// --- U07: cups and half cups ---------------------------------------------------------------------------------------------------------------------------------

const cups: Geo4Family = {
  family: 'cups',
  skill: 'U07: how many cups does a carton fill, and how much is half a cup? (everything in mL, exactly)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const cup = pick(r, [200, 250, 500]);
    const litres = pick(r, difficulty === 'basic' ? [1, 2] : [1, 2, 3, 4]);
    const carton = whole(litres, 'L', 'mL');
    const variant = difficulty === 'basic' ? pick(r, ['cups', 'half'] as const) : pick(r, ['cups', 'half', 'halfCups'] as const);
    const answer = variant === 'cups' ? carton / cup : variant === 'half' ? cup / 2 : (carton / cup) * 2;
    if (!Number.isInteger(answer)) throw new Error('cups do not divide the carton');
    const params = { l: litres, ml: carton, cup, half: cup / 2, n: answer };
    return numQuestion({
      id,
      family: 'cups',
      difficulty,
      promptKey: kc(`ask.cups.${variant}`),
      promptParams: params,
      answer,
      unit: variant === 'half' ? 'mL' : undefined,
      feedbackKey: kc(`fb.cups.${variant}`),
      feedbackParams: params,
    });
  },
};

// --- U08-U10: combining bottles -----------------------------------------------------------------------------------------------------------------------------------

const BOTTLES = [500, 1000, 1500, 2000];

interface Need {
  have: number[];
  target: number;
  shortfall: number;
}
/** A target in whole litres and two bottles already owned that do not reach it. */
function needOf(r: Rand, exact: boolean): Need {
  for (let guard = 0; guard < 500; guard += 1) {
    const have = [pick(r, BOTTLES), pick(r, BOTTLES)];
    const target = whole(int(r, 3, 6), 'L', 'mL');
    const shortfall = target - have[0] - have[1];
    if (shortfall > 0 && shortfall <= 2000 && (!exact || BOTTLES.includes(shortfall))) return { have, target, shortfall };
  }
  throw new Error('no bottle problem');
}
const bottleText = (ml: number): string => decimal(ml, 'mL', 'L');

const bottleShortfall: Geo4Family = {
  family: 'bottleShortfall',
  skill: 'U08-U09: bottles of 1½ L, 1 L ... together: how much is still missing for a target? (answer in mL)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const { have, target, shortfall } = needOf(r, false);
    const params = {
      a: bottleText(have[0]),
      b: bottleText(have[1]),
      t: whole(target, 'mL', 'L'),
      sum: have[0] + have[1],
      sumL: bottleText(have[0] + have[1]),
      tml: target,
      n: shortfall,
      l: unitText('L'),
    };
    return numQuestion({
      id,
      family: 'bottleShortfall',
      difficulty,
      promptKey: kc('ask.bottle.short'),
      promptParams: params,
      answer: shortfall,
      unit: 'mL',
      feedbackKey: kc('fb.bottle.short'),
      feedbackParams: params,
      mistakes: [{ value: have[0] + have[1], key: kc('fb.bottle.shortHave'), params }],
    });
  },
};

const bottleChoice: Geo4Family = {
  family: 'bottleChoice',
  skill: 'U10: choose the smallest bottle to add from the sizes in the shop; the rule on extra water is stated (some extra is fine, or exactly enough)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const exact = difficulty === 'advanced' && r() < 0.5;
    const { have, target, shortfall } = needOf(r, exact);
    const sizes = shuffled(r, BOTTLES);
    const correct = exact ? BOTTLES.find((s) => s === shortfall)! : Math.min(...BOTTLES.filter((s) => s >= shortfall));
    const params = {
      a: bottleText(have[0]),
      b: bottleText(have[1]),
      t: whole(target, 'mL', 'L'),
      need: shortfall,
      sizeL: bottleText(correct),
      l: unitText('L'),
    };
    return choiceQuestion({
      id,
      family: 'bottleChoice',
      difficulty,
      promptKey: kc(exact ? 'ask.bottle.exact' : 'ask.bottle.smallest'),
      promptParams: params,
      options: sizes.map((s): ChoiceOption => ({ id: String(s), label: bottleText(s), unit: unitKey('L') })),
      correctId: String(correct),
      columns: 2,
      answerText: `${bottleText(correct)} L`,
      explain: (picked) => ({ messageKey: kc(picked !== null && Number(picked) < shortfall ? 'fb.bottle.tooSmall' : exact ? 'fb.bottle.exact' : 'fb.bottle.smallest'), messageParams: params }),
    });
  },
};

// --- U11-U13: cubic metres ---------------------------------------------------------------------------------------------------------------------------------------

const floorHeight: Geo4Family = {
  family: 'floorHeight',
  skill: 'U11-U12: volume in m³ is the floor area (m²) times the height (m); area and volume are different kinds of quantity',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : 9);
    const floor = dims[0] * dims[1];
    const volume = floor * dims[2];
    const variant = difficulty === 'basic' ? 'volume' : pick(r, ['volume', 'floor', 'volumeFromArea'] as const);
    const params = { dims: dimsText(dims), a: dims[0], b: dims[1], h: dims[2], floor, v: volume, m: unitText('m'), m2: unitText('m2'), m3: unitText('m3') };
    const answer = variant === 'floor' ? floor : volume;
    return {
      ...numQuestion({
        id,
        family: 'floorHeight',
        difficulty,
        promptKey: kc(`ask.room.${variant}`),
        promptParams: params,
        noteKey: kc('note.notToScale'),
        answer,
        unit: variant === 'floor' ? 'm2' : 'm3',
        feedbackKey: kc(`fb.room.${variant}`),
        feedbackParams: params,
        mistakes: [{ value: variant === 'floor' ? volume : floor, key: kc('fb.room.mix'), params }],
      }),
      solid: solidOf(dims, r, { labels: variant === 'volumeFromArea' ? [lengthLabel(r, 2, dims)] : labelsOf(r, dims) }),
    };
  },
};

const buildRoom: Geo4Family = {
  family: 'buildRoom',
  skill: 'U13: possible floors, and other cuboids with the same volume (every box that matches counts)',
  difficulties: ['intermediate', 'advanced'],
  response: 'dims',
  make: ({ random: r, difficulty, id }) => {
    const given = pick(r, boxesOfVolume(pick(r, [24, 30, 36, 48])).filter((b) => b[2] <= 12));
    const volume = given[0] * given[1] * given[2];
    const height = pick(r, given);
    const byHeight = difficulty === 'intermediate';
    const params = { v: volume, h: height, dims: dimsText(given), m: unitText('m'), m3: unitText('m3') };
    const other = pick(r, boxesOfVolume(volume).filter((b) => !sameBox(b, given) && b[2] <= 12));
    return dimsQuestion({
      id,
      family: 'buildRoom',
      difficulty,
      promptKey: kc(byHeight ? 'ask.buildRoom.height' : 'ask.buildRoom.other'),
      promptParams: params,
      max: 20,
      unit: 'm',
      solution: byHeight ? given : other,
      judge: (dims) => {
        const product = boxVolume(dims);
        if (product !== volume) return { correct: false, messageKey: kc('fb.buildRoom.volume'), messageParams: { ...params, dims: dimsText(dims), n: product } };
        if (byHeight && !dims.includes(height)) return { correct: false, messageKey: kc('fb.buildRoom.height'), messageParams: { ...params, dims: dimsText(dims) } };
        if (!byHeight && sameBox(dims, given)) return { correct: false, messageKey: kc('fb.buildRoom.same'), messageParams: { ...params, dims: dimsText(dims) } };
        return { correct: true, messageKey: kc('fb.buildRoom.ok'), messageParams: { ...params, dims: dimsText(dims) } };
      },
      invalid: { messageKey: kc('fb.invalidBox') },
      answerText: dimsText(byHeight ? given : other),
    });
  },
};

// --- U14-U15: pools and tanks ---------------------------------------------------------------------------------------------------------------------------------------

const poolTank: Geo4Family = {
  family: 'poolTank',
  skill: 'U14-U15: litres in a tank or a pool: 1 m³ = 1000 dm³ = 1000 L; how many bottles it takes to fill',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const variants: ('dm' | 'm' | 'bottles')[] = difficulty === 'basic' ? ['dm'] : difficulty === 'intermediate' ? ['dm', 'm'] : ['m', 'bottles'];
    const variant = pick(r, variants);
    if (variant === 'dm') {
      const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 6 : 9);
      const litres = whole(boxVolumeIn(dims, 'dm'), 'cm3', 'L');
      const params = { dims: dimsText(dims), n: litres, dm: unitText('dm'), dm3: unitText('dm3'), l: unitText('L') };
      return { ...numQuestion({ id, family: 'poolTank', difficulty, promptKey: kc('ask.tank.dm'), promptParams: params, noteKey: kc('note.notToScale'), answer: litres, unit: 'L', feedbackKey: kc('fb.tank.dm'), feedbackParams: params }), solid: solidOf(dims, r, { labels: labelsOf(r, dims) }) };
    }
    let dims = randomDims(r, 'distinct', 1, difficulty === 'advanced' ? 9 : 4);
    // up to 99 m³, so the answer in litres has at most five digits
    while (boxVolume(dims) > 99) dims = randomDims(r, 'distinct', 1, 9);
    const m3 = boxVolume(dims);
    const litres = whole(m3, 'm3', 'L');
    if (variant === 'm') {
      const params = { dims: dimsText(dims), v: m3, n: litres, m: unitText('m'), m3: unitText('m3'), l: unitText('L'), dm3: unitText('dm3') };
      return { ...numQuestion({ id, family: 'poolTank', difficulty, promptKey: kc('ask.tank.m'), promptParams: params, noteKey: kc('note.notToScale'), answer: litres, unit: 'L', feedbackKey: kc('fb.tank.m'), feedbackParams: params }), solid: solidOf(dims, r, { labels: labelsOf(r, dims) }) };
    }
    // bottles: the number of bottles that fill the tank, the bottle size dividing the litres
    const size = pick(r, [10, 20, 25, 50].filter((s) => litres % s === 0));
    const count = litres / size;
    const params = { dims: dimsText(dims), v: m3, lit: litres, size, n: count, m: unitText('m'), m3: unitText('m3'), l: unitText('L') };
    return { ...numQuestion({ id, family: 'poolTank', difficulty, promptKey: kc('ask.tank.bottles'), promptParams: params, noteKey: kc('note.notToScale'), answer: count, feedbackKey: kc('fb.tank.bottles'), feedbackParams: params }), solid: solidOf(dims, r, { labels: labelsOf(r, dims) }) };
  },
};

// --- U16: a sensible unit -----------------------------------------------------------------------------------------------------------------------------------------------

export const EVERYDAY: { id: string; unit: 'cm3' | 'dm3' | 'm3' }[] = [
  { id: 'dice', unit: 'cm3' },
  { id: 'eraser', unit: 'cm3' },
  { id: 'sugarCube', unit: 'cm3' },
  { id: 'shoeBox', unit: 'dm3' },
  { id: 'microwave', unit: 'dm3' },
  { id: 'suitcase', unit: 'dm3' },
  { id: 'classroom', unit: 'm3' },
  { id: 'truckBox', unit: 'm3' },
  { id: 'gym', unit: 'm3' },
];

const sensibleUnit: Geo4Family = {
  family: 'sensibleUnit',
  skill: 'U16: choose a sensible unit of volume for an everyday object: cm³ for small things, dm³ for medium ones, m³ for rooms (sizes are approximate)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const item = pick(r, difficulty === 'basic' ? EVERYDAY.filter((e) => e.unit !== 'dm3') : EVERYDAY);
    const units: ('cm3' | 'dm3' | 'm3')[] = ['cm3', 'dm3', 'm3'];
    return choiceQuestion({
      id,
      family: 'sensibleUnit',
      difficulty,
      promptKey: kc('ask.sensible'),
      promptParams: { thing: `i18n:geometry4.capacity.thing.${item.id}` },
      noteKey: kc('note.approx'),
      options: units.map((u) => ({ id: u, labelKey: unitKey(u) })),
      correctId: item.unit,
      columns: 3,
      answerText: item.unit,
      explain: (picked) => {
        const order = units as string[];
        const key = picked === null || picked === item.unit ? 'ok' : order.indexOf(picked) < order.indexOf(item.unit) ? 'tooSmall' : 'tooBig';
        return { messageKey: kc(`fb.sensible.${key}`), messageParams: { thing: `i18n:geometry4.capacity.thing.${item.id}`, u: unitText(item.unit) } };
      },
    });
  },
};

// --- Mixed review: soil bags and aquariums -----------------------------------------------------------------------------------------------------------------------------

const soilBags: Geo4Family = {
  family: 'soilBags',
  skill: 'Review: do the bags of soil fill the flower bed? (the bed in dm, the bags in litres: 1 dm³ = 1 L), and how many bags are needed',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 6 : 9);
    const need = whole(boxVolumeIn(dims, 'dm'), 'cm3', 'L');
    const bag = pick(r, [10, 20, 25, 30, 40, 50]);
    const wantEnough = r() < 0.5;
    const bagsNeeded = Math.ceil(need / bag);
    const bags = wantEnough ? bagsNeeded + int(r, 0, 1) : Math.max(1, bagsNeeded - int(r, 1, 2));
    const enough = bags * bag >= need;
    const params = { dims: dimsText(dims), need, bag, bags, total: bags * bag, dm: unitText('dm'), l: unitText('L'), diff: Math.abs(bags * bag - need) };
    return {
      ...choiceQuestion({
        id,
        family: 'soilBags',
        difficulty,
        promptKey: kc('ask.soil'),
        promptParams: params,
        noteKey: kc('note.notToScale'),
        options: YES_NO,
        correctId: enough ? 'yes' : 'no',
        columns: 2,
        answerText: enough ? 'yes' : 'no',
        explain: () => ({ messageKey: kc(enough ? 'fb.soil.yes' : 'fb.soil.no'), messageParams: params }),
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
    };
  },
};

interface Tank {
  dims: Vec;
  unit: 'cm' | 'dm';
}
const litresOf = (t: Tank): number => whole(boxVolumeIn(t.dims, t.unit), 'cm3', 'L');

const aquariumPick: Geo4Family = {
  family: 'aquariumPick',
  skill: 'Review: which aquariums hold exactly the stated number of litres? dimensions in dm or in cm (convert before comparing)',
  difficulties: ['intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const target = pick(r, [24, 30, 36, 48, 60]);
    const mixed = difficulty === 'advanced';
    const asTank = (dims: Vec): Tank => (mixed && r() < 0.5 ? { dims: dims.map((d) => d * 10) as Vec, unit: 'cm' } : { dims, unit: 'dm' });
    const exacts = shuffled(r, boxesOfVolume(target).filter((b) => b[2] <= 10 && b[0] >= 2));
    const good = exacts.slice(0, int(r, 1, 2)).map((b) => asTank(shuffled(r, b) as Vec));
    const bad: Tank[] = [];
    for (let guard = 0; bad.length < 3 && guard < 200; guard += 1) {
      const dims = randomDims(r, 'distinct', 2, 10);
      const tank = asTank(dims);
      if (litresOf(tank) !== target && !bad.some((b) => b.dims.join() === tank.dims.join())) bad.push(tank);
    }
    const tanks = shuffled(r, [...good, ...bad]);
    const options: ChoiceOption[] = tanks.map((t, i) => ({ id: `t${i}`, label: dimsText(t.dims), unit: unitKey(t.unit) }));
    const correct = options.filter((_, i) => litresOf(tanks[i]) === target).map((o) => o.id);
    const params = { n: target, l: unitText('L'), list: correct.length };
    return multiQuestion({
      id,
      family: 'aquariumPick',
      difficulty,
      promptKey: kc('ask.aquarium'),
      promptParams: params,
      options,
      correct,
      columns: 2,
      explain: () => ({ messageKey: kc('fb.aquarium'), messageParams: params }),
      answerText: correct.join(', '),
    });
  },
};

const buildAquarium: Geo4Family = {
  family: 'buildAquarium',
  skill: 'Review: build an aquarium that holds a target number of litres (edges in dm; every box with that volume is right)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'dims',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'basic' ? 5 : 8);
    const litres = boxVolume(dims);
    const edge = difficulty === 'basic' ? undefined : pick(r, dims);
    const params = { n: litres, e: edge ?? 0, l: unitText('L'), dm: unitText('dm') };
    return dimsQuestion({
      id,
      family: 'buildAquarium',
      difficulty,
      promptKey: kc(edge === undefined ? 'ask.buildTank.any' : 'ask.buildTank.edge'),
      promptParams: params,
      max: 20,
      unit: 'dm',
      solution: dims,
      judge: (built) => {
        const product = whole(boxVolumeIn(built, 'dm'), 'cm3', 'L');
        if (product !== litres) return { correct: false, messageKey: kc('fb.buildTank.volume'), messageParams: { ...params, dims: dimsText(built), n: product, want: litres } };
        if (edge !== undefined && !built.includes(edge)) return { correct: false, messageKey: kc('fb.buildTank.edge'), messageParams: { ...params, dims: dimsText(built) } };
        return { correct: matchesBox(built, litres, edge), messageKey: kc('fb.buildTank.ok'), messageParams: { ...params, dims: dimsText(built) } };
      },
      invalid: { messageKey: kc('fb.invalidBox') },
      answerText: dimsText(dims),
    });
  },
};

export const CAPACITY_FAMILIES: Geo4Family[] = [
  dmCube,
  dm3Cuboids,
  convertVolume,
  unitFact,
  kindOfUnit,
  cartonCapacity,
  cups,
  bottleShortfall,
  bottleChoice,
  floorHeight,
  buildRoom,
  poolTank,
  sensibleUnit,
  soilBags,
  aquariumPick,
  buildAquarium,
];

/**
 * Density (G4G-08, D01-D08): water is about 1 g in each cm³ (so 1 L is about 1 kg), 1000 g = 1 kg, density as the mass of one
 * cubic centimetre, which of equal samples is heaviest, the mass from a volume and a density, the volume from a mass, which
 * material has this mass and volume, and masses written in grams and in kilograms. The densities are the rounded exercise
 * densities of `src/geometry/solids/density.ts` (water 1, iron 8, copper 9, silver 10, gold 19 g/cm³), not exact physical
 * constants; samples are solid and the same all through (no buoyancy, no chemistry, no forces). The Hebrew copy uses the
 * everyday word for what a scale shows. Every answer is computed by the engine; kilograms are exact rationals.
 */
import type { ChoiceOption, Geo4Family } from '../../question';
import {
  MATERIALS,
  WATER_GRAMS_PER_LITRE,
  boxVolume,
  byMassDescending,
  convert,
  convertWhole,
  identifyMaterial,
  massOf,
  materialById,
  sameAmount,
  volumeOfMass,
  type Material,
  type MaterialId,
  type UnitId,
  type Vec,
} from '../../../geometry/solids';
import { formatRational, parseRational, rat } from '../../../signedNumbers/rational';
import { lengthLabel, randomDims, solidOf } from '../cuboids/common';
import { choiceQuestion, dimsText, int, kd, multiQuestion, numQuestion, pick, shuffled, unitKey, unitText, type Rand } from './common';

const materialText = (id: MaterialId): string => `i18n:geometry4.density.material.${id}`;
const labelsOf = (r: Rand, dims: Vec) => [0, 1, 2].map((axis) => lengthLabel(r, axis as 0 | 1 | 2, dims));
const whole = (value: number, from: UnitId, to: UnitId): number => {
  const out = convertWhole(value, from, to);
  if (out === null) throw new Error(`${value} ${from} is not a whole number of ${to}`);
  return out;
};
const water = materialById('water');

// --- D01-D02: water ---------------------------------------------------------------------------------------------------------------------------------

type WaterAsk = 'litreGrams' | 'mlGrams' | 'litresKg' | 'gramsMl' | 'kgLitres';

const waterFacts: Geo4Family = {
  family: 'waterFacts',
  skill: 'D01-D02: water is about 1 g in each cm³: 1 mL is about 1 g and 1 L is about 1000 g = 1 kg (approximate, textbook rounding)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const ask = pick(r, (difficulty === 'basic' ? ['litreGrams', 'mlGrams', 'mlGrams'] : difficulty === 'intermediate' ? ['litresKg', 'gramsMl', 'mlGrams'] : ['kgLitres', 'litresKg', 'gramsMl']) as WaterAsk[]);
    const k = ask === 'litreGrams' ? 1 : ask === 'mlGrams' ? int(r, 2, 9) * 50 : int(r, 2, 40);
    let answer: number;
    let unit: UnitId | undefined;
    let prompt: Record<string, string | number>;
    if (ask === 'litreGrams') {
      answer = massOf(water, whole(1, 'L', 'cm3'));
      unit = 'g';
      prompt = { n: 1 };
    } else if (ask === 'mlGrams') {
      answer = massOf(water, k);
      unit = 'g';
      prompt = { n: k };
    } else if (ask === 'litresKg') {
      answer = whole(massOf(water, whole(k, 'L', 'cm3')), 'g', 'kg');
      unit = 'kg';
      prompt = { n: k };
    } else if (ask === 'gramsMl') {
      answer = k * 50;
      unit = 'mL';
      prompt = { n: k * 50 };
    } else {
      answer = k;
      unit = 'L';
      prompt = { n: k };
    }
    if (ask === 'gramsMl' && volumeOfMass(water, k * 50) !== answer) throw new Error('water: 1 g is 1 cm3');
    if (ask === 'kgLitres' && whole(massOf(water, whole(answer, 'L', 'cm3')), 'g', 'kg') !== k) throw new Error('water: 1 kg is 1 L');
    const params = { ...prompt, per: WATER_GRAMS_PER_LITRE, g: unitText('g'), kg: unitText('kg'), l: unitText('L'), ml: unitText('mL'), a: answer };
    return numQuestion({
      id,
      family: 'waterFacts',
      difficulty,
      promptKey: kd(`ask.water.${ask}`),
      promptParams: params,
      noteKey: kd('note.approx'),
      answer,
      unit,
      feedbackKey: kd(`fb.water.${ask}`),
      feedbackParams: params,
    });
  },
};

// --- D03: what density is -------------------------------------------------------------------------------------------------------------------------------

const densityIdea: Geo4Family = {
  family: 'densityIdea',
  skill: 'D03: density is the mass of one cubic centimetre of a material (grams for each cm³); equal volumes of different materials have different masses',
  difficulties: ['basic', 'intermediate'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const m = pick(r, MATERIALS.filter((x) => x.id !== 'water'));
    const order = shuffled(r, ['mass', 'volume', 'size']);
    const params = { material: materialText(m.id), d: m.density, g: unitText('g'), cm3: unitText('cm3') };
    return choiceQuestion({
      id,
      family: 'densityIdea',
      difficulty,
      promptKey: kd('ask.idea'),
      promptParams: params,
      noteKey: kd('note.exercise'),
      options: order.map((o) => ({ id: o, labelKey: kd(`opt.idea.${o}`) })),
      correctId: 'mass',
      columns: 1,
      answerText: 'mass',
      explain: (picked) => ({ messageKey: kd(picked === null || picked === 'mass' ? 'fb.idea.ok' : `fb.idea.${picked}`), messageParams: params }),
    });
  },
};

// --- D04: same size, which is heavier -------------------------------------------------------------------------------------------------------------------------

const heaviest: Geo4Family = {
  family: 'heaviest',
  skill: 'D04: samples of the same volume: the material with the larger density has the larger mass (name the heaviest or the lightest)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const n = difficulty === 'basic' ? 3 : 4;
    const ids = shuffled(r, MATERIALS.map((m) => m.id)).slice(0, n);
    const mode = difficulty === 'basic' ? 'heaviest' : pick(r, ['heaviest', 'lightest'] as const);
    const ranked = byMassDescending(ids);
    const answer = mode === 'heaviest' ? ranked[0] : ranked[ranked.length - 1];
    const volume = pick(r, [5, 10, 20, 50]);
    const params = { v: volume, cm3: unitText('cm3'), g: unitText('g'), best: materialText(answer), n: massOf(materialById(answer), volume), d: materialById(answer).density };
    return choiceQuestion({
      id,
      family: 'heaviest',
      difficulty,
      promptKey: kd(`ask.${mode}`),
      promptParams: params,
      noteKey: kd('note.exercise'),
      options: ids.map((x): ChoiceOption => ({ id: x, labelKey: `geometry4.density.material.${x}` })),
      correctId: answer,
      columns: 2,
      answerText: answer,
      explain: () => ({ messageKey: kd(`fb.${mode}`), messageParams: params }),
    });
  },
};

// --- D05-D06: mass from volume ------------------------------------------------------------------------------------------------------------------------------------

const massFromVolume: Geo4Family = {
  family: 'massFromVolume',
  skill: 'D05-D06: the mass of a sample = its volume × the mass of 1 cm³ (250 cm³ of exercise gold: 250 × 19 = 4750 g)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const m: Material = pick(r, difficulty === 'basic' ? MATERIALS.slice(0, 3) : MATERIALS);
    let volume: number;
    let dims: Vec | null = null;
    if (difficulty === 'basic') volume = int(r, 2, 9);
    else if (difficulty === 'intermediate') volume = int(r, 2, 10) * 5;
    else {
      dims = randomDims(r, 'distinct', 2, 9);
      volume = boxVolume(dims);
    }
    const answer = massOf(m, volume);
    const params = { material: materialText(m.id), d: m.density, v: volume, n: answer, dims: dims ? dimsText(dims) : '', cm3: unitText('cm3'), g: unitText('g') };
    const q = numQuestion({
      id,
      family: 'massFromVolume',
      difficulty,
      promptKey: kd(dims ? 'ask.mass.box' : 'ask.mass.volume'),
      promptParams: params,
      noteKey: kd('note.exercise'),
      answer,
      unit: 'g',
      feedbackKey: kd('fb.mass.ok'),
      feedbackParams: params,
      mistakes: [{ value: volume + m.density, key: kd('fb.mass.added'), params }].filter((x) => x.value !== answer),
    });
    return dims ? { ...q, solid: solidOf(dims, r, { labels: labelsOf(r, dims) }) } : q;
  },
};

const volumeFromMass: Geo4Family = {
  family: 'volumeFromMass',
  skill: 'D06: the volume of a sample from its mass and the density: how many cm³ have this mass? (divide, or ask which number of cm³ times the density gives the mass)',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const m = pick(r, MATERIALS.filter((x) => x.id !== 'water'));
    const volume = difficulty === 'intermediate' ? int(r, 2, 12) : int(r, 10, 90);
    const mass = massOf(m, volume);
    if (volumeOfMass(m, mass) !== volume) throw new Error('volume from mass');
    const params = { material: materialText(m.id), d: m.density, m: mass, n: volume, cm3: unitText('cm3'), g: unitText('g') };
    return numQuestion({
      id,
      family: 'volumeFromMass',
      difficulty,
      promptKey: kd('ask.volumeFromMass'),
      promptParams: params,
      noteKey: kd('note.exercise'),
      answer: volume,
      unit: 'cm3',
      feedbackKey: kd('fb.volumeFromMass.ok'),
      feedbackParams: params,
      mistakes: [{ value: mass, key: kd('fb.volumeFromMass.mass'), params }],
    });
  },
};

// --- D07: which material is it ---------------------------------------------------------------------------------------------------------------------------------------

const identifyQuestion: Geo4Family = {
  family: 'identifyMaterial',
  skill: 'D07: which material is it? divide the mass by the volume to get the mass of 1 cm³, and match it with the table (masses in g or kg)',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const m = pick(r, MATERIALS.filter((x) => x.id !== 'water' || difficulty === 'basic'));
    // in kg only when the mass is a tidy number of kg: 1000 g divides it
    const kgVolumes = [125, 250, 375, 500, 100, 200, 300, 400, 1000];
    const useKg = difficulty === 'advanced';
    const volume = useKg ? pick(r, kgVolumes.filter((v) => (m.density * v) % 100 === 0)) : difficulty === 'basic' ? int(r, 2, 9) : int(r, 2, 12) * 5;
    const mass = massOf(m, volume);
    const found = identifyMaterial(mass, volume);
    if (!found || found.id !== m.id) throw new Error('identification');
    const others = shuffled(r, MATERIALS.filter((x) => x.id !== m.id)).slice(0, 3);
    const options = shuffled(r, [m, ...others]).map((x): ChoiceOption => ({ id: x.id, labelKey: `geometry4.density.material.${x.id}` }));
    const massText = useKg ? formatRational(convert(rat(mass), 'g', 'kg'), 'decimal') : String(mass);
    const params = { v: volume, m: massText, mu: unitText(useKg ? 'kg' : 'g'), g: mass, d: m.density, material: materialText(m.id), cm3: unitText('cm3'), gu: unitText('g') };
    return choiceQuestion({
      id,
      family: 'identifyMaterial',
      difficulty,
      promptKey: kd('ask.identify'),
      promptParams: params,
      noteKey: kd('note.exercise'),
      options,
      correctId: m.id,
      columns: 2,
      answerText: m.id,
      explain: () => ({ messageKey: kd(useKg ? 'fb.identify.kg' : 'fb.identify.mass'), messageParams: params }),
    });
  },
};

// --- D08: masses in grams and kilograms ------------------------------------------------------------------------------------------------------------------------

const massLabels: Geo4Family = {
  family: 'massLabels',
  skill: 'D03, D08: match masses written in grams and in kilograms (1000 g = 1 kg); a number that is ten times too big or too small is not the same mass',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'multi',
  make: ({ random: r, difficulty, id }) => {
    const grams = pick(r, difficulty === 'basic' ? [1000, 2000, 3000, 5000] : difficulty === 'intermediate' ? [1500, 2500, 4500, 500] : [1250, 3750, 4750, 750]);
    const target = { value: rat(grams), unit: 'g' as UnitId };
    // a label is the number as written and the unit it is written with; what it means is read back from the text
    type Label = { shown: string; unit: UnitId };
    const kgText = (g: number): string => formatRational(convert(rat(g), 'g', 'kg'), 'decimal');
    const meaning = (l: Label) => ({ value: parseRational(l.shown) ?? rat(-1), unit: l.unit });
    const rights: Label[] = [{ shown: kgText(grams), unit: 'kg' }];
    if (difficulty !== 'basic') rights.push({ shown: String(grams), unit: 'g' });
    const candidates: Label[] = [
      { shown: String(grams * 10), unit: 'g' },
      { shown: String(grams / 10), unit: 'g' },
      { shown: String(grams), unit: 'kg' },
      { shown: kgText(grams * 10), unit: 'kg' },
      { shown: kgText(grams / 10), unit: 'kg' },
    ];
    // only labels that really are not the same mass are wrong options: the verdict is the exact value of what is written
    const wrongs = shuffled(r, candidates.filter((l) => Number.isInteger(Number(l.shown) * 10) && !sameAmount(meaning(l), target)));
    const labelled = shuffled(r, [...rights, ...wrongs.slice(0, difficulty === 'basic' ? 2 : 3)]);
    const options: ChoiceOption[] = labelled.map((l, i) => ({ id: `m${i}`, label: l.shown, unit: unitKey(l.unit) }));
    const correct = options.filter((_, i) => sameAmount(meaning(labelled[i]), target)).map((o) => o.id);
    if (correct.length === 0 || correct.length === options.length) throw new Error('mass labels need right and wrong ones');
    const params = { g: grams, kg: formatRational(convert(rat(grams), 'g', 'kg'), 'decimal'), gu: unitText('g'), ku: unitText('kg') };
    return multiQuestion({
      id,
      family: 'massLabels',
      difficulty,
      promptKey: kd('ask.labels'),
      promptParams: params,
      options,
      correct,
      columns: 2,
      explain: () => ({ messageKey: kd('fb.labels'), messageParams: params }),
      answerText: correct.join(', '),
    });
  },
};

// --- D02: a tank of water --------------------------------------------------------------------------------------------------------------------------------------------

const waterTank: Geo4Family = {
  family: 'waterTank',
  skill: 'D01-D02, U04: a full tank of water: dm³ is litres, and 1 L of water is about 1 kg (approximate)',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, 'distinct', 2, difficulty === 'intermediate' ? 6 : 9);
    const litres = whole(boxVolume(dims) * 1000, 'cm3', 'L');
    const grams = massOf(water, whole(litres, 'L', 'cm3'));
    const kg = whole(grams, 'g', 'kg');
    const params = { dims: dimsText(dims), l: litres, n: kg, dm: unitText('dm'), kg: unitText('kg'), lu: unitText('L') };
    return {
      ...numQuestion({
        id,
        family: 'waterTank',
        difficulty,
        promptKey: kd('ask.tank'),
        promptParams: params,
        noteKey: kd('note.approx'),
        answer: kg,
        unit: 'kg',
        feedbackKey: kd('fb.tank'),
        feedbackParams: params,
      }),
      solid: solidOf(dims, r, { labels: labelsOf(r, dims) }),
    };
  },
};

// --- D08: a heavy block in kilograms ------------------------------------------------------------------------------------------------------------------------------

const KG_BLOCKS: { id: MaterialId; volumes: number[] }[] = [
  { id: 'iron', volumes: [125, 250, 375, 500] },
  { id: 'silver', volumes: [100, 200, 300, 400] },
  { id: 'water', volumes: [1000, 2000, 3000] },
  { id: 'copper', volumes: [1000, 2000] },
  { id: 'gold', volumes: [1000] },
];

const blockKg: Geo4Family = {
  family: 'blockKg',
  skill: 'D05, D08: the mass of a large sample in kilograms: find the grams (volume × density), then 1000 g = 1 kg',
  difficulties: ['intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const block = pick(r, difficulty === 'intermediate' ? KG_BLOCKS.slice(0, 3) : KG_BLOCKS);
    const m = materialById(block.id);
    const volume = pick(r, block.volumes);
    const grams = massOf(m, volume);
    const kg = whole(grams, 'g', 'kg');
    const params = { material: materialText(m.id), d: m.density, v: volume, g: grams, n: kg, cm3: unitText('cm3'), gu: unitText('g'), ku: unitText('kg') };
    return numQuestion({
      id,
      family: 'blockKg',
      difficulty,
      promptKey: kd('ask.blockKg'),
      promptParams: params,
      noteKey: kd('note.exercise'),
      answer: kg,
      unit: 'kg',
      feedbackKey: kd('fb.blockKg.ok'),
      feedbackParams: params,
      mistakes: [{ value: grams, key: kd('fb.blockKg.grams'), params }].filter((x) => x.value <= 99999),
    });
  },
};

export const DENSITY_FAMILIES: Geo4Family[] = [waterFacts, densityIdea, heaviest, massFromVolume, volumeFromMass, identifyQuestion, massLabels, waterTank, blockKg];

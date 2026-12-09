/**
 * The price and cost problems (perimeter and area, textbook ch. 33) and the
 * water-level and displacement problems (cuboid volume, ch. 34 section D).
 * Each family is checked against an independent oracle (a lattice count, a
 * step-by-step simulation, plain exact arithmetic on the values the prompt
 * states), over many seeds, and every wrong answer must grade as wrong.
 */
import { describe, expect, it, vi } from 'vitest';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { gradeAnswer, type SignedQuestion } from '../question';
import { canonicalAnswer } from '../answers';
import { add, eq, mul, parseRational, rat, sub, type Rational } from '../rational';
import { solidFigureProblems } from '../solids/solidModel';
import { rectUnit } from '../units/areaRectQuestions';
import { rtUnit } from '../units/areaRightTriQuestions';
import { diagUnit } from '../units/areaDiagQuestions';
import { paReviewUnit } from '../units/areaReviewQuestions';
import { volumeUnit } from '../units/solidVolumeQuestions';
import { cbReviewUnit } from '../units/solidReviewQuestions';
import { lookupCopy, missingCopy, signedFoundationCopy } from './copy';

vi.setConfig({ testTimeout: 900_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
interface Unit {
  build: (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
  generate: (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];
}
const unitOf = (unit: unknown): Unit => unit as Unit;

const COST: [Unit, string, Level][] = [
  [unitOf(rectUnit), 'priceTiles', 'basic'],
  [unitOf(rectUnit), 'priceArea', 'intermediate'],
  [unitOf(rectUnit), 'priceFence', 'intermediate'],
  [unitOf(rectUnit), 'priceBorder', 'advanced'],
  [unitOf(rectUnit), 'pricePath', 'advanced'],
  [unitOf(rectUnit), 'priceCompare', 'advanced'],
  [unitOf(rtUnit), 'priceTriangle', 'intermediate'],
  [unitOf(diagUnit), 'sailCost', 'intermediate'],
];
const WATER: [string, Level][] = [
  ['levelFromVolume', 'basic'],
  ['levelLitres', 'intermediate'],
  ['dm3Convert', 'intermediate'],
  ['displacement', 'advanced'],
  ['pourBetween', 'advanced'],
  ['fillRate', 'advanced'],
];
const volume = unitOf(volumeUnit);

const build = (unit: Unit, family: string, level: Level, seed: number): SignedQuestion =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 104729 + 7), id: `g-${family}-${level}-${seed}` });

const R = (value: unknown): Rational => {
  const parsed = parseRational(String(value));
  if (!parsed) throw new Error(`not a number: ${String(value)}`);
  return parsed;
};
const answerOf = (q: SignedQuestion): Rational => R(canonicalAnswer(q));
const values = (q: SignedQuestion) => q.promptValues ?? {};
const key = (q: SignedQuestion): string => q.promptKey.split('.').pop()!;
const times = (...xs: Rational[]): Rational => xs.reduce((p, x) => mul(p, x), rat(1));

describe('price and cost problems', () => {
  it.each(COST)('%#: %s builds sound, graded questions; no wrong answer grades correct; the cost is a whole number of shekels', (unit, family, level) => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unit, family, level, seed);
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      expect(answerOf(q).d === 1 || key(q) === 'borderArea', `${q.id} ${canonicalAnswer(q)}`).toBe(true);
      expect(q.traps?.length, q.id).toBeGreaterThanOrEqual(2);
      for (const trap of q.traps ?? []) expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.messageKey}`).toBe(false);
    }
  });

  it('priceTiles: a lattice count of tiles on the floor gives the number, and the cost is that number times the price', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unitOf(rectUnit), 'priceTiles', 'basic', seed);
      const v = values(q);
      const wCm = R(v.w).n * (100 / R(v.w).d);
      const hCm = R(v.h).n * (100 / R(v.h).d);
      const side = Number(v.s);
      let tiles = 0;
      for (let x = 0; x + side <= wCm; x += side) for (let y = 0; y + side <= hCm; y += side) tiles += 1;
      expect(tiles * side * side, q.id).toBe(wCm * hCm); // they fit exactly
      expect(eq(answerOf(q), rat(key(q) === 'tilesCost' ? tiles * Number(v.p) : tiles)), q.id).toBe(true);
    }
  });

  it('priceArea: the painted area is the wall less the opening, times the price per m²', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unitOf(rectUnit), 'priceArea', seed % 2 ? 'intermediate' : 'basic', seed);
      const v = values(q);
      const hole = q.promptRefs?.hole?.values;
      const wall = times(R(v.w), R(v.h));
      const painted = hole ? sub(wall, times(R(hole.a), R(hole.b))) : wall;
      expect(eq(answerOf(q), times(painted, R(v.p))), q.id).toBe(true);
      expect(hole === undefined, q.id).toBe(key(q) === 'paintWall');
    }
  });

  it('priceFence: the fenced length is the perimeter less the gate, times the price per metre', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unitOf(rectUnit), 'priceFence', 'intermediate', seed);
      const v = values(q);
      const perimeter = times(rat(2), add(R(v.a), R(v.b)));
      const fenced = key(q) === 'fenceGate' ? sub(perimeter, R(v.g)) : perimeter;
      expect(eq(answerOf(q), times(fenced, R(v.p))), q.id).toBe(true);
      expect(q.poly?.sides?.map((s) => s.value), q.id).toEqual([Number(v.a), Number(v.b)]);
    }
  });

  it('priceBorder: a 5 cm lattice of the room gives the border area and the tile count', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unitOf(rectUnit), 'priceBorder', 'advanced', seed);
      const v = values(q);
      const a = Number(v.a) * 20;
      const b = Number(v.b) * 20; // cells of 5 cm
      let border = 0;
      let inner = 0;
      for (let x = 0; x < a; x += 1) {
        for (let y = 0; y < b; y += 1) {
          const strip = x < 10 || y < 10 || x >= a - 10 || y >= b - 10; // 50 cm = 10 cells
          if (strip) border += 1;
          else inner += 1;
        }
      }
      if (key(q) === 'borderArea') expect(eq(answerOf(q), rat(border, 400)), q.id).toBe(true);
      else {
        const sideCells = Number(v.s) * 20;
        expect(inner % (sideCells * sideCells), q.id).toBe(0);
        expect(eq(answerOf(q), rat((inner / (sideCells * sideCells)) * Number(v.p))), q.id).toBe(true);
      }
    }
  });

  it('pricePath: a 5 cm lattice of the path divided by the cells of one tile gives the number of tiles', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const q = build(unitOf(rectUnit), 'pricePath', 'advanced', seed);
      const v = values(q);
      const width = R(v.p).n * (20 / R(v.p).d); // cells
      const a = Number(v.a) * 20;
      const b = Number(v.b) * 20;
      let path = 0;
      for (let x = 0; x < a + 2 * width; x += 1) for (let y = 0; y < b + 2 * width; y += 1) if (x < width || y < width || x >= a + width || y >= b + width) path += 1;
      const tileCells = (Number(v.t1) / 5) * (Number(v.t2) / 5);
      expect(path % tileCells, q.id).toBe(0);
      const count = path / tileCells;
      expect(eq(answerOf(q), rat(key(q) === 'pathCost' ? count * Number(v.price) : count)), q.id).toBe(true);
    }
  });

  it('priceCompare: the difference of two offers, each counted tile by tile', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(unitOf(rectUnit), 'priceCompare', 'advanced', seed);
      const v = values(q);
      const wCm = R(v.w).n * (100 / R(v.w).d);
      const hCm = R(v.h).n * (100 / R(v.h).d);
      const cost = (side: number, price: number) => {
        let tiles = 0;
        for (let x = 0; x + side <= wCm; x += side) for (let y = 0; y + side <= hCm; y += side) tiles += 1;
        expect(tiles * side * side, q.id).toBe(wCm * hCm);
        return tiles * price;
      };
      const [c1, c2] = [cost(Number(v.s1), Number(v.p1)), cost(Number(v.s2), Number(v.p2))];
      expect(c1, q.id).not.toBe(c2);
      expect(eq(answerOf(q), rat(Math.abs(c1 - c2))), q.id).toBe(true);
    }
  });

  it('the sail and the triangular bed: area priced per m², cables per metre, exactly', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const sail = build(unitOf(diagUnit), 'sailCost', 'intermediate', seed);
      const v = values(sail);
      const area = times(R(v.len1), R(v.len2), rat(1, 2));
      const expected = add(times(area, R(v.pFabric)), times(add(R(v.len1), R(v.len2)), R(v.pCable)));
      expect(eq(answerOf(sail), expected), sail.id).toBe(true);
      expect(sail.poly?.measures?.some((m) => m.kind === 'area' && Math.abs(m.value - Number(area.n) / area.d) < 1e-9), sail.id).toBe(true);
      const bed = build(unitOf(rtUnit), 'priceTriangle', 'intermediate', seed);
      const w = values(bed);
      expect(eq(answerOf(bed), times(R(w.a), R(w.b), rat(1, 2), R(w.p))), bed.id).toBe(true);
    }
  });
});

// --- water ---------------------------------------------------------------------------------------------------------------------

const dimsOf = (q: SignedQuestion): number[] => (q.solid?.kind === 'box' ? q.solid.dims : []);

describe('water level and displacement problems', () => {
  it.each(WATER)('%s builds sound, graded questions with a sound figure; no wrong answer grades correct', (family, level) => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(volume, family, level, seed);
      assertQuestionIsSound(q);
      expect(solidFigureProblems(q.solid!), q.id).toEqual([]);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      expect(q.traps?.length, q.id).toBeGreaterThanOrEqual(2);
      for (const trap of q.traps ?? []) expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.messageKey}`).toBe(false);
    }
  });

  it('levelFromVolume: pouring the volume in, layer by layer, reaches the stated height; the picture shows the true level', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(volume, 'levelFromVolume', 'basic', seed);
      const v = values(q);
      const [a, b, c] = [Number(v.a), Number(v.b), Number(v.c)];
      expect(dimsOf(q).slice().sort(), q.id).toEqual([a, b, c].sort());
      if (key(q) === 'level') {
        let poured = 0;
        let height = 0;
        while (poured < Number(v.V)) {
          poured += a * b;
          height += 1;
        }
        expect(poured, q.id).toBe(Number(v.V));
        expect(height, q.id).toBeLessThan(c);
        expect(Number(canonicalAnswer(q)), q.id).toBe(height);
        expect(q.solid?.kind === 'box' && q.solid.water, q.id).toBeFalsy();
      } else {
        expect(Number(canonicalAnswer(q)), q.id).toBe(a * b * Number(v.h));
        expect(q.solid?.kind === 'box' && q.solid.water?.fraction, q.id).toBeCloseTo(Number(v.h) / c, 9);
      }
    }
  });

  it('levelLitres and dm3Convert: litres, dm³ and cm³ agree with a count of unit cubes', () => {
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(volume, 'levelLitres', 'intermediate', seed);
      const v = values(q);
      const kind = key(q);
      const a = Number(v.a);
      const b = Number(v.b);
      if (kind === 'litresToLevelCm') {
        const cm3 = Number(v.L) * 1000;
        expect(cm3 % (a * b), q.id).toBe(0);
        expect(Number(canonicalAnswer(q)), q.id).toBe(cm3 / (a * b));
      } else if (kind === 'litresToLevelDm') {
        expect(Number(v.L) % (a * b), q.id).toBe(0); // 1 litre = 1 dm³
        expect(Number(canonicalAnswer(q)), q.id).toBe(Number(v.L) / (a * b));
      } else {
        expect(Number(canonicalAnswer(q)), q.id).toBe(a * b * Number(v.h)); // dm³ = litres
      }
    }
    for (let seed = 0; seed < 400; seed += 1) {
      const q = build(volume, 'dm3Convert', 'intermediate', seed);
      const v = values(q);
      const dims = [Number(v.a), Number(v.b), Number(v.c)];
      const cm = key(q) === 'cmToDm3' || key(q) === 'cmToLitres';
      // The 10 cm cubes (1 dm³ = 1 litre each) that fill a box given in cm, or the cm³ cubes of a box given in dm, or its litres.
      const cubes = cm ? (dims[0] / 10) * (dims[1] / 10) * (dims[2] / 10) : key(q) === 'dm3ToCm3' ? dims[0] * dims[1] * dims[2] * 1000 : dims[0] * dims[1] * dims[2];
      expect(Number(canonicalAnswer(q)), q.id).toBe(cubes);
    }
  });

  it('displacement: the volume of the stone is the extra water volume at the new level, and nothing overflows', () => {
    const fractions: Record<string, Rational> = { quarter: rat(1, 4), third: rat(1, 3), half: rat(1, 2), twoThirds: rat(2, 3), threeQuarters: rat(3, 4) };
    for (let seed = 0; seed < 500; seed += 1) {
      const q = build(volume, 'displacement', 'advanced', seed);
      const v = values(q);
      const figure = q.solid?.kind === 'box' ? q.solid : undefined;
      expect(figure?.water?.object, q.id).toBe(true);
      expect(figure!.water!.was!, q.id).toBeLessThan(figure!.water!.fraction);
      const dims = figure!.dims;
      const tank = dims[0] * dims[1] * dims[2];
      if (key(q) === 'cubeFractions') {
        const from = fractions[q.promptRefs!.from.key.split('.').pop()!];
        const to = fractions[q.promptRefs!.to.key.split('.').pop()!];
        expect(dims.every((d) => d === Number(v.e)), q.id).toBe(true);
        expect(figure!.water!.was!, q.id).toBeCloseTo(from.n / from.d, 9);
        expect(figure!.water!.fraction, q.id).toBeCloseTo(to.n / to.d, 9);
        expect(eq(answerOf(q), mul(rat(tank), sub(to, from))), q.id).toBe(true);
      } else if (key(q) === 'stoneVolume') {
        expect(Number(canonicalAnswer(q)), q.id).toBe(dims[0] * dims[1] * (Number(v.h2) - Number(v.h1)));
        expect(Number(v.h2), q.id).toBeLessThanOrEqual(dims[2]);
        expect(figure!.water!.fraction, q.id).toBeCloseTo(Number(v.h2) / dims[2], 9);
      } else {
        const h2 = Number(canonicalAnswer(q));
        expect(dims[0] * dims[1] * h2 - dims[0] * dims[1] * Number(v.h1), q.id).toBe(Number(v.V)); // the water plus the stone
        expect(h2, q.id).toBeLessThanOrEqual(dims[2]);
        expect(figure!.water!.fraction, q.id).toBeCloseTo(h2 / dims[2], 9);
      }
    }
  });

  it('pourBetween: the second tank gets exactly the water of the first, and does not overflow', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      const q = build(volume, 'pourBetween', 'advanced', seed);
      const v = values(q);
      const first = Number(v.a1) * Number(v.b1) * Number(v.c1);
      const base2 = Number(v.a2) * Number(v.b2);
      const capacity2 = base2 * Number(v.c2);
      if (key(q) === 'pourLevel') {
        const h = Number(canonicalAnswer(q));
        expect(h * base2, q.id).toBe(first);
        expect(h, q.id).toBeLessThanOrEqual(Number(v.c2));
      } else {
        expect(capacity2, q.id).toBeLessThan(first);
        expect(Number(canonicalAnswer(q)), q.id).toBe(first - capacity2);
      }
    }
  });

  it('fillRate: a minute-by-minute simulation reaches the level in the stated time', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      const q = build(volume, 'fillRate', 'advanced', seed);
      const v = values(q);
      const base = Number(v.a) * Number(v.b);
      const rate = Number(v.r);
      if (key(q) === 'rateMinutes') {
        let minutes = 0;
        let water = 0;
        while (water < base * Number(v.h)) {
          water += rate;
          minutes += 1;
        }
        expect(water, q.id).toBe(base * Number(v.h)); // reached exactly, not passed
        expect(Number(canonicalAnswer(q)), q.id).toBe(minutes);
      } else {
        let water = 0;
        for (let minute = 0; minute < Number(v.t); minute += 1) water += rate;
        expect(water % base, q.id).toBe(0);
        expect(Number(canonicalAnswer(q)), q.id).toBe(water / base);
        expect(water / base, q.id).toBeLessThan(Number(v.c));
      }
    }
  });
});

describe('stress and the figure model', () => {
  it('thousands of seeds: every new family stays sound, graded, never repeats one question, and covers every variant', () => {
    const everything: [Unit, string, Level][] = [...COST, ...WATER.map(([family, level]) => [volume, family, level] as [Unit, string, Level])];
    for (const [unit, family, level] of everything) {
      const variants = new Set<string>();
      const distinct = new Set<string>();
      for (let seed = 5000; seed < 8000; seed += 1) {
        const q = build(unit, family, level, seed);
        assertQuestionIsSound(q);
        expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
        for (const trap of q.traps ?? []) expect(gradeAnswer(q, trap.answer), `${q.id} ${trap.messageKey}`).toBe(false);
        variants.add(key(q));
        distinct.add(`${JSON.stringify(q.promptValues)}|${canonicalAnswer(q)}`);
      }
      expect(distinct.size, family).toBeGreaterThan(100);
      expect(variants.size, `${family}: ${[...variants].join(',')}`).toBeGreaterThanOrEqual({ priceTiles: 2, priceArea: 2, priceFence: 2, priceBorder: 2, pricePath: 2, levelFromVolume: 2, levelLitres: 3, dm3Convert: 4, displacement: 3, pourBetween: 2, fillRate: 2 }[family] ?? 1);
    }
  });

  it('a drawn water level must be between 0 and 1, and an earlier level may not be above the new one', () => {
    const q = build(volume, 'displacement', 'advanced', 1);
    const box = q.solid!;
    if (box.kind !== 'box') throw new Error('box expected');
    expect(solidFigureProblems(box)).toEqual([]);
    expect(solidFigureProblems({ ...box, water: { fraction: 1.2 } }).length).toBe(1);
    expect(solidFigureProblems({ ...box, water: { fraction: 0 } }).length).toBe(1);
    expect(solidFigureProblems({ ...box, water: { fraction: 0.4, was: 0.6 } }).length).toBe(1);
    expect(solidFigureProblems({ ...box, water: { fraction: 0.6, was: 0.4, object: true } })).toEqual([]);
  });

  it('shuffled options and the drawing never mix: the stone figure is never drawn in a tank that is clamped out of scale', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      for (const [family, level] of WATER) {
        const q = build(volume, family, level, seed);
        const box = q.solid!;
        if (box.kind !== 'box') throw new Error('box expected');
        expect(box.notToScale, q.id).toBeFalsy();
        expect(Math.min(...box.dims) / Math.max(...box.dims), q.id).toBeGreaterThanOrEqual(0.4);
      }
    }
  });
});

// --- the reviews and the copy ------------------------------------------------------------------------------------------

describe('reviews, sessions and copy', () => {
  it('the new families appear in the practice sessions and in the reviews', () => {
    const seen = (unit: Unit, level: Level): Set<string> => new Set(unit.generate({ difficulty: level, count: 20, seed: 5 }).map((entry) => entry.payload!.family));
    for (const [unit, family, level] of COST) expect(seen(unit, level), family).toContain(family);
    for (const [family, level] of WATER) expect(seen(volume, level), family).toContain(family);
    const review = (unit: unknown, level: Level) => new Set(unitOf(unit).generate({ difficulty: level, count: 20, seed: 5 }).map((entry) => entry.payload!.family));
    expect(review(paReviewUnit, 'basic')).toContain('rect.priceTiles');
    expect(review(paReviewUnit, 'intermediate')).toContain('pd.sailCost');
    expect(review(paReviewUnit, 'advanced')).toContain('rect.priceBorder');
    expect(review(cbReviewUnit, 'basic')).toContain('volume.levelFromVolume');
    expect(review(cbReviewUnit, 'intermediate')).toContain('volume.levelLitres');
    expect(review(cbReviewUnit, 'advanced')).toContain('volume.displacement');
  });

  it('every key, placeholder and trap message exists in both languages; the Hebrew copy has no Latin unit that could flip to "cm 5"', () => {
    const missing = new Set<string>();
    const used = new Set<string>();
    const examples: SignedQuestion[] = [];
    for (const [unit, family, level] of COST) for (let seed = 0; seed < 120; seed += 1) examples.push(build(unit, family, level, seed));
    for (const [family, level] of WATER) for (let seed = 0; seed < 120; seed += 1) examples.push(build(volume, family, level, seed));
    for (const q of examples) {
      const keys = [q.promptKey, q.explanationKey, ...Object.values(q.promptRefs ?? {}).map((ref) => ref.key), ...(q.traps ?? []).map((trap) => trap.messageKey)];
      if (q.solid?.summary.includes('.')) keys.push(q.solid.summary);
      for (const k of keys) {
        used.add(k);
        for (const m of missingCopy([k])) missing.add(m);
      }
      for (const language of ['en', 'he'] as const) {
        const check = (text: string | undefined, given: Record<string, unknown>) => {
          for (const m of (text ?? '').matchAll(/\{\{(\w+)\}\}/g)) if (!(m[1] in given)) missing.add(`${language}:${q.family}: {{${m[1]}}} has no value`);
        };
        check(lookupCopy(language, q.promptKey), { ...values(q), ...(q.promptRefs ?? {}) });
        check(lookupCopy(language, q.explanationKey), q.explanationValues ?? {});
        for (const ref of Object.values(q.promptRefs ?? {})) check(lookupCopy(language, ref.key), ref.values ?? {});
        for (const trap of q.traps ?? []) check(lookupCopy(language, trap.messageKey), trap.values ?? {});
      }
    }
    expect([...missing]).toEqual([]);
    // Every string written in the two new fragments is used by some generated question.
    const written = (language: 'en' | 'he'): string[] => {
      const out: string[] = [];
      const walk = (node: unknown, path: string) => {
        if (typeof node === 'string') out.push(path);
        else if (node && typeof node === 'object') for (const [k, child] of Object.entries(node)) walk(child, path ? `${path}.${k}` : k);
      };
      walk((signedFoundationCopy[language] as Record<string, Record<string, unknown>>).areaUnit.cost, 'areaUnit.cost');
      walk((signedFoundationCopy[language] as Record<string, Record<string, unknown>>).cuboidUnit.water, 'cuboidUnit.water');
      return out;
    };
    for (const language of ['en', 'he'] as const) expect(written(language).filter((k) => !used.has(k)), language).toEqual([]);
    // Hebrew: units are written in Hebrew, so no Latin letter sits next to a number (only the symbols S and P appear).
    for (const path of written('he')) {
      const text = (lookupCopy('he', path) ?? '').replace(/\{\{\w+\}\}/g, '');
      const latin = text.match(/[A-Za-z]+/g) ?? [];
      expect(latin.filter((word) => word !== 'S' && word !== 'P'), path).toEqual([]);
    }
  });

  it('the book words appear: price, cost, shekels, water height, cubic decimetre, dimensions', () => {
    const he = JSON.stringify([(signedFoundationCopy.he as Record<string, Record<string, unknown>>).areaUnit.cost, (signedFoundationCopy.he as Record<string, Record<string, unknown>>).cuboidUnit.water]);
    for (const word of ['מחיר', 'עלות', 'ש״ח', 'גובה המים', 'דצמ״ק', 'ממדי']) expect(he, word).toContain(word);
  });
});

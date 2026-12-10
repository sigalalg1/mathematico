import { describe, expect, it } from 'vitest';
import heArea from '../../i18n/locales/he/fragments/geometry4.g4g03.json';
import enArea from '../../i18n/locales/en/fragments/geometry4.g4g03.json';
import heSurface from '../../i18n/locales/he/fragments/geometry4.surface.json';
import enSurface from '../../i18n/locales/en/fragments/geometry4.surface.json';
import { assertQuestionIsSound, buildGeo4Session, decodeIds, GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { SURFACE_UNIT_FAMILIES, generateSurfaceQuestions } from '../units/surface/questions';
import { boxesOfVolume } from '../units/surface/surfaceFamilies';
import { createSeededRandom } from '../../utils/seededRandom';
import { anySixTimesWorks, cubeEdgeFromSurface, faceByName, faceDims, FACE_IDS, hiddenFaceIds, pairAreas, surfaceArea, surfaceByUnitSquares, type Vec } from '../../geometry/solids';

type Tree = { [key: string]: string | Tree };
const flatten = (node: Tree, prefix = ''): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, flatten(value, path));
  }
  return out;
};
const HE = { ...flatten(heArea as Tree), ...flatten(heSurface as Tree) };
const EN = { ...flatten(enArea as Tree), ...flatten(enSurface as Tree) };
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);
const each = (family: Geo4Family, fn: (q: Geo4Question, level: (typeof GEO4_DIFFICULTIES)[number], seed: number) => void) => {
  for (const level of family.difficulties) for (const seed of SEEDS) fn(make(family, seed, level), level, seed);
};
const fam = (name: string): Geo4Family => SURFACE_UNIT_FAMILIES.find((f) => f.family === name)!;
const dimsOf = (text: unknown): Vec => String(text).split(' × ').map(Number) as Vec;

/** A tiny independent evaluator of "2 × (3 × 4) + 5": products bind tighter than sums, brackets group. */
function evaluateText(source: string): number {
  const tokens = source.replace(/[⁦⁩]/g, '').match(/\d+|[+×()]/g)!;
  let at = 0;
  const sum = (): number => {
    let v = product();
    while (tokens[at] === '+') { at += 1; v += product(); }
    return v;
  };
  const product = (): number => {
    let v = atom();
    while (tokens[at] === '×') { at += 1; v *= atom(); }
    return v;
  };
  const atom = (): number => {
    if (tokens[at] === '(') { at += 1; const v = sum(); at += 1; return v; }
    const v = Number(tokens[at]);
    at += 1;
    return v;
  };
  return sum();
}

describe('G4G-07 surface area families', () => {
  it('has the expected families and every tier mixes several of them', () => {
    expect(SURFACE_UNIT_FAMILIES.map((f) => f.family)).toEqual([
      'coverFace', 'selectByArea', 'totalSix', 'pairsStrategy', 'compareBoxes', 'unitsOfArea', 'cubeFromEdge', 'cubeReverse', 'wrapping', 'sixFacesCube', 'sixFacesFix', 'contrast', 'faceAreasSum',
    ]);
    for (const level of GEO4_DIFFICULTIES) expect(SURFACE_UNIT_FAMILIES.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(8);
  });

  it('every generated question is sound, accepts its own solution, and is the same for the same seed', () => {
    for (const family of SURFACE_UNIT_FAMILIES) {
      each(family, (q, level, seed) => {
        assertQuestionIsSound(q);
        expect(q.evaluate(q.solution).correct, `${family.family} ${level} ${seed}`).toBe(true);
        const again = make(family, seed, level);
        const text = (x: Geo4Question) => JSON.stringify(x, (_, v) => (typeof v === 'function' ? undefined : v));
        expect(text(again)).toBe(text(q));
      });
    }
  });

  it('a wrong or malformed answer is explained and never throws', () => {
    for (const family of SURFACE_UNIT_FAMILIES) {
      each(family, (q) => {
        for (const value of ['', 'x', '0', '999', '-1', 'o9,o8', 'b9', '\u0000']) {
          const e = q.evaluate(value);
          expect(typeof e.correct).toBe('boolean');
          expect(e.messageKey).toBeTruthy();
        }
      });
    }
  });

  it('sessions of 5, 10 and 20 are valid, varied, and use several kinds of answer (not all multiple choice)', () => {
    const kinds = new Set<string>();
    for (const count of [5, 10, 20]) {
      for (const level of GEO4_DIFFICULTIES) {
        const session = generateSurfaceQuestions({ difficulty: level, count, seed: 11 });
        expect(session).toHaveLength(count);
        expect(new Set(session.map((e) => e.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 5));
        for (const e of session) kinds.add(e.payload!.response.type === 'solid' ? 'solid' : e.payload!.response.type);
      }
    }
    expect(kinds).toEqual(new Set(['choice', 'count', 'multi', 'solid']));
    expect(() => buildGeo4Session(SURFACE_UNIT_FAMILIES, { difficulty: 'basic', count: 3, seed: 1 })).not.toThrow();
  });
});

describe('G4G-07 surface area mathematics (checked against counting the unit squares of the solid)', () => {
  it('total of six faces: the answer is the unit-square count, dimensions are bounded, and the shortcuts are refused', () => {
    each(fam('totalSix'), (q) => {
      const dims = q.solid!.dims;
      expect(Number(q.solution)).toBe(surfaceByUnitSquares(dims));
      expect(Number(q.solution)).toBeLessThanOrEqual(999);
      expect(dims.every((d) => Number.isInteger(d) && d >= 1 && d <= 12)).toBe(true);
      expect(anySixTimesWorks(dims)).toBe(false);
      const [ab, ac, bc] = pairAreas(dims);
      for (const wrong of [ab + ac + bc, dims[0] * dims[1] * dims[2], 6 * ab]) if (wrong !== Number(q.solution)) expect(q.evaluate(String(wrong)).correct).toBe(false);
    });
  });

  it('the surface of the fixtures: 2 x 3 x 4 is 52, a cube with edge 4 is 96, 486 goes back to 9', () => {
    expect(surfaceByUnitSquares([2, 3, 4])).toBe(52);
    expect(surfaceByUnitSquares([4, 4, 4])).toBe(96);
    expect(cubeEdgeFromSurface(486)).toBe(9);
    let sawEdge9 = false;
    for (const seed of Array.from({ length: 400 }, (_, i) => i)) {
      const q = make(fam('cubeReverse'), seed, 'advanced');
      if (q.promptParams!.s === 486) {
        sawEdge9 = true;
        expect(q.solution).toBe('9');
      }
    }
    expect(sawEdge9).toBe(true);
  });

  it('cube from the edge, and back: the answer matches the unit squares of the cube, with no roots', () => {
    each(fam('cubeFromEdge'), (q) => {
      const e = Number(q.promptParams!.e);
      expect(Number(q.solution)).toBe(surfaceByUnitSquares([e, e, e]));
      expect(q.evaluate(String(e * e)).correct).toBe(false);
    });
    each(fam('cubeReverse'), (q) => {
      const s = Number(q.promptParams!.s);
      const e = Number(q.solution);
      expect(surfaceByUnitSquares([e, e, e])).toBe(s);
      expect(cubeEdgeFromSurface(s)).toBe(e);
      expect(q.evaluate(String(s / 6)).correct).toBe(false);
      expect(q.promptKey).not.toMatch(/root/i);
    });
  });

  it('cover a face: the count is the product of the face sides, for a visible face in the basic tier', () => {
    each(fam('coverFace'), (q, level) => {
      const face = faceByName(String(q.promptParams!.face));
      const [a, b] = faceDims(face, q.solid!.dims);
      expect(Number(q.solution)).toBe(a * b);
      expect(q.solid!.unitGrid).toBe(level === 'basic');
      expect(q.solid!.letters).toBe(true);
      if (level === 'basic') expect(hiddenFaceIds(q.solid!.view)).not.toContain(face);
      if (2 * (a + b) !== a * b) expect(q.evaluate(String(2 * (a + b))).correct).toBe(false);
    });
  });

  it('select by area: exactly the faces of that area, opposite faces together, and one face fewer is wrong', () => {
    each(fam('selectByArea'), (q) => {
      const dims = q.solid!.dims;
      const n = Number(q.promptParams!.n);
      const want = FACE_IDS.filter((f) => faceDims(f, dims).reduce((p, x) => p * x, 1) === n);
      expect([...decodeIds(q.solution)].sort()).toEqual([...want].sort());
      expect(want.length % 2).toBe(0);
      expect(q.evaluate(want.slice(1).join(',')).correct).toBe(false);
      expect(q.evaluate([...want].reverse().join(',')).correct).toBe(true);
    });
  });

  it('calculations that work: every option is judged by its value; several different forms are accepted, wrong forms are not', () => {
    const rightForms = new Set<string>();
    each(fam('pairsStrategy'), (q) => {
      if (q.response.type !== 'multi') throw new Error('multi');
      const dims = dimsOf(q.promptParams!.dims);
      const total = surfaceArea(dims);
      const verdicts = q.response.options.map((o) => ({ id: o.id, value: evaluateText(o.label!), label: o.label! }));
      expect(verdicts.filter((v) => v.value === total).map((v) => v.id).sort()).toEqual(decodeIds(q.solution).sort());
      expect(verdicts.some((v) => v.value !== total)).toBe(true);
      for (const v of verdicts) if (v.value === total) rightForms.add(v.label.replace(/\d+/g, 'n'));
      // accepting an equivalent strategy: the answer does not depend on the order the right ones are picked
      expect(q.evaluate([...decodeIds(q.solution)].reverse().join(',')).correct).toBe(true);
      expect(q.evaluate(verdicts.filter((v) => v.value !== total).map((v) => v.id).join(',')).correct).toBe(false);
    });
    expect(rightForms.size).toBeGreaterThanOrEqual(3);
  });

  it('comparing boxes: the right choice has the least (or most) surface by unit-square count; boxes of equal volume still differ', () => {
    let equalVolume = 0;
    each(fam('compareBoxes'), (q, level) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const boxes = q.response.options.map((o) => ({ id: o.id, dims: dimsOf(o.label), s: surfaceByUnitSquares(dimsOf(o.label)) }));
      expect(new Set(boxes.map((b) => b.s)).size).toBe(boxes.length);
      const best = q.promptKey.endsWith('least') ? Math.min(...boxes.map((b) => b.s)) : Math.max(...boxes.map((b) => b.s));
      expect(boxes.find((b) => b.id === q.solution)!.s).toBe(best);
      if (level === 'advanced') {
        const volumes = boxes.map((b) => b.dims[0] * b.dims[1] * b.dims[2]);
        expect(new Set(volumes).size).toBe(1);
        equalVolume += 1;
      }
    });
    expect(equalVolume).toBeGreaterThan(5);
    for (const v of [24, 36, 48, 60]) for (const dims of boxesOfVolume(v)) expect(dims[0] * dims[1] * dims[2]).toBe(v);
  });

  it('six times one face: only the cube is always right; the other boxes are plain; the repair gives the true surface area', () => {
    each(fam('sixFacesCube'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const boxes = q.response.options.map((o) => ({ id: o.id, dims: dimsOf(o.label) }));
      const cubes = boxes.filter((b) => b.dims[0] === b.dims[1] && b.dims[1] === b.dims[2]);
      expect(cubes.map((b) => b.id)).toEqual([q.solution]);
      for (const b of boxes) if (b.id !== q.solution) expect(anySixTimesWorks(b.dims)).toBe(false);
    });
    each(fam('sixFacesFix'), (q) => {
      const dims = dimsOf(q.promptParams!.dims);
      expect(Number(q.solution)).toBe(surfaceByUnitSquares(dims));
      expect(q.evaluate(String(q.promptParams!.six)).correct).toBe(false);
    });
  });

  it('wrapping: closed or open (five faces), in whole square units, with the lid named by its sides', () => {
    const kinds = new Set<string>();
    each(fam('wrapping'), (q, level) => {
      const dims = dimsOf(q.promptParams!.dims);
      const open = q.promptKey.includes('.open.');
      kinds.add(open ? 'open' : 'closed');
      if (level === 'basic') expect(open).toBe(false);
      expect(Number(q.solution)).toBe(open ? surfaceByUnitSquares(dims) - dims[0] * dims[1] : surfaceByUnitSquares(dims));
      expect(q.promptParams!.open).toBe(`${dims[0]} × ${dims[1]}`);
      if (open) expect(q.evaluate(String(surfaceByUnitSquares(dims))).correct).toBe(false);
    });
    expect(kinds).toEqual(new Set(['open', 'closed']));
  });

  it('three face areas: the answer is twice the sum, once the sum is refused', () => {
    each(fam('faceAreasSum'), (q) => {
      const { x, y, z } = q.promptParams as { x: number; y: number; z: number };
      expect(Number(q.solution)).toBe(2 * (x + y + z));
      expect(q.evaluate(String(x + y + z)).correct).toBe(false);
    });
  });

  it('units and covering versus filling: square units are right, and each contrast item has one right kind', () => {
    each(fam('unitsOfArea'), (q) => {
      expect(q.solution).toBe('sq');
      expect(q.evaluate('len').correct).toBe(false);
      expect(q.evaluate('cube').correct).toBe(false);
    });
    const surfaceItems = ['paintOutside', 'wrapGift', 'cardboardBox', 'tilePool'];
    each(fam('contrast'), (q) => {
      const wantsSurface = q.promptKey.endsWith('surface');
      expect(surfaceItems.includes(q.solution)).toBe(wantsSurface);
      if (q.response.type !== 'choice') throw new Error('choice');
      expect(q.response.options.filter((o) => surfaceItems.includes(o.id) === wantsSurface)).toHaveLength(1);
    });
  });
});

describe('G4G-07 surface area copy', () => {
  it('Hebrew and English have the same keys and the same placeholders', () => {
    const he = Object.keys(HE).filter((k) => k.startsWith('geometry4.surfaceArea'));
    const en = Object.keys(EN).filter((k) => k.startsWith('geometry4.surfaceArea'));
    expect(he.sort()).toEqual(en.sort());
    for (const key of en) expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
    for (const key of en) {
      expect(EN[key].trim()).not.toBe('');
      expect(HE[key].trim()).not.toBe('');
    }
  });

  it('every key a question uses exists in both languages and every placeholder has a value', () => {
    for (const family of SURFACE_UNIT_FAMILIES) {
      each(family, (q) => {
        const need: { key: string; params: Record<string, unknown> }[] = [{ key: q.promptKey, params: q.promptParams ?? {} }];
        if (q.noteKey) need.push({ key: q.noteKey, params: {} });
        const values = ['', '1', '0', '999', 'x', ...(q.response.type === 'choice' || q.response.type === 'multi' ? q.response.options.map((o) => o.id) : []), q.solution];
        for (const v of values) {
          const e = q.evaluate(v);
          need.push({ key: e.messageKey, params: e.messageParams ?? {} });
        }
        if (q.response.type === 'choice' || q.response.type === 'multi') for (const o of q.response.options) if (o.labelKey) need.push({ key: o.labelKey, params: {} });
        for (const { key, params } of need) {
          expect(EN[key], `en ${key}`).toBeTruthy();
          expect(HE[key], `he ${key}`).toBeTruthy();
          for (const p of placeholders(EN[key])) expect(Object.keys(params), `${key} needs ${p}`).toContain(p);
        }
      });
    }
  });

  it('the Hebrew copy uses the book words: no forbidden terms', () => {
    const text = Object.entries(HE).filter(([k]) => k.startsWith('geometry4.surfaceArea')).map(([, v]) => v).join('\n');
    for (const bad of [/קדקוד/, /מידות/, /תבנית/, /פאות מנוגדות/, /שורש/]) expect(text).not.toMatch(bad);
  });
});

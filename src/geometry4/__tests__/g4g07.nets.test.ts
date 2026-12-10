import { describe, expect, it } from 'vitest';
import heArea from '../../i18n/locales/he/fragments/geometry4.g4g03.json';
import enArea from '../../i18n/locales/en/fragments/geometry4.g4g03.json';
import heNets from '../../i18n/locales/he/fragments/geometry4.nets.json';
import enNets from '../../i18n/locales/en/fragments/geometry4.nets.json';
import heSolids from '../../i18n/locales/he/fragments/solids.nets.json';
import enSolids from '../../i18n/locales/en/fragments/solids.nets.json';
import { assertQuestionIsSound, buildGeo4Session, decodeIds, GEO4_DIFFICULTIES, NET_COLORS, type Geo4Family, type Geo4Question, type NetColor } from '../question';
import { NET_UNIT_FAMILIES, generateNetQuestions } from '../units/surface/questions';
import { createSeededRandom } from '../../utils/seededRandom';
import {
  checkBoxNet,
  coloringOfNet,
  cornersOfCube,
  diagnoseNet,
  foldNet3D,
  foldAngles,
  foldedCorners,
  foldedFaces,
  hasBlock,
  hingeTree,
  netArea,
  netConnected,
  oppositeColor,
  overlappingPair,
  sameDims,
  showsCorner,
  slotCandidates,
  surfaceArea,
  surfaceByUnitSquares,
  type NetRect,
  type Vec,
} from '../../geometry/solids';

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
const HE = { ...flatten(heArea as Tree), ...flatten(heNets as Tree), ...flatten(heSolids as Tree) };
const EN = { ...flatten(enArea as Tree), ...flatten(enNets as Tree), ...flatten(enSolids as Tree) };
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

type Level = (typeof GEO4_DIFFICULTIES)[number];
const make = (family: Geo4Family, seed: number, level: Level): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const each = (family: Geo4Family, fn: (q: Geo4Question, level: Level, seed: number) => void) => {
  for (const level of family.difficulties) for (const seed of SEEDS) fn(make(family, seed, level), level, seed);
};
const fam = (name: string): Geo4Family => NET_UNIT_FAMILIES.find((f) => f.family === name)!;
const dimsOf = (text: unknown): Vec => String(text).split(' × ').map(Number) as Vec;
const rectsOfOption = (q: Geo4Question): NetRect[][] => (q.response.type === 'choice' || q.response.type === 'multi' ? q.response.options.map((o) => o.net!.rects) : []);

/** Folds panels in 3D and says whether each is exactly one face of a box of these dimensions (used for five panels too): independent of the rolling check. */
function foldsInto(rects: NetRect[], dims: Vec, count: number): boolean {
  if (rects.length !== count || overlappingPair(rects) || !netConnected(rects)) return false;
  const tree = hingeTree(rects);
  const corners = foldedCorners(rects, tree, foldAngles(tree, tree.maxDepth));
  const all = corners.flat();
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k])));
  if (!sameDims([0, 1, 2].map((k) => hi[k] - lo[k]), dims)) return false;
  const used = new Set<string>();
  for (const face of corners) {
    const flat = [0, 1, 2].find((k) => lo[k] < hi[k] && face.every((p) => p[k] === face[0][k]) && (face[0][k] === lo[k] || face[0][k] === hi[k]));
    if (flat === undefined) return false;
    for (const k of [0, 1, 2].filter((x) => x !== flat)) if (Math.min(...face.map((p) => p[k])) !== lo[k] || Math.max(...face.map((p) => p[k])) !== hi[k]) return false;
    used.add(`${flat}${face[0][flat] === hi[flat] ? '+' : '-'}`);
  }
  return used.size === count;
}

describe('G4G-07 net families', () => {
  it('has the expected families and every tier mixes several of them', () => {
    expect(NET_UNIT_FAMILIES.map((f) => f.family)).toEqual([
      'cubeNetYesNo', 'cubeNetPick', 'netWhyNot', 'colorOpposite', 'colorPairs', 'colorCorner', 'colorWhichNet', 'cuboidNetYesNo', 'cuboidNetPick', 'sameBox', 'inferDims', 'netSurface', 'completeCube', 'completeCuboid', 'openBoxNet',
    ]);
    for (const level of GEO4_DIFFICULTIES) expect(NET_UNIT_FAMILIES.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(7);
  });

  it('every generated question is sound, accepts its own solution, and is the same for the same seed', () => {
    for (const family of NET_UNIT_FAMILIES) {
      each(family, (q, level, seed) => {
        assertQuestionIsSound(q);
        expect(q.evaluate(q.solution).correct, `${family.family} ${level} ${seed}`).toBe(true);
        const text = (x: Geo4Question) => JSON.stringify(x, (_, v) => (typeof v === 'function' ? undefined : v));
        expect(text(make(family, seed, level))).toBe(text(q));
      });
    }
  });

  it('a wrong or malformed answer is explained and never throws', () => {
    for (const family of NET_UNIT_FAMILIES) {
      each(family, (q) => {
        for (const value of ['', 'x', '0', '999', '-1', 'Z,Y', '9.9.9.9', '\u0000', 'red,blue']) {
          const e = q.evaluate(value);
          expect(typeof e.correct).toBe('boolean');
          expect(e.messageKey).toBeTruthy();
        }
      });
    }
  });

  it('sessions of 5, 10 and 20 are valid and varied, with choice, count, multi and net-placing answers', () => {
    const kinds = new Set<string>();
    for (const count of [5, 10, 20]) {
      for (const level of GEO4_DIFFICULTIES) {
        const session = generateNetQuestions({ difficulty: level, count, seed: 5 });
        expect(session).toHaveLength(count);
        expect(new Set(session.map((e) => e.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 5));
        for (const e of session) kinds.add(e.payload!.response.type);
      }
    }
    expect(kinds).toEqual(new Set(['choice', 'count', 'multi', 'netslots']));
    expect(() => buildGeo4Session(NET_UNIT_FAMILIES, { difficulty: 'basic', count: 3, seed: 1 })).not.toThrow();
  });
});

describe('G4G-07 cube nets', () => {
  it('yes or no: the verdict is the real 3D fold, the fold is shown only for a net that folds, and the reason fits', () => {
    const verdicts = new Set<string>();
    each(fam('cubeNetYesNo'), (q) => {
      const rects = q.net!.rects;
      const folds = foldedFaces(rects) !== null;
      verdicts.add(q.solution);
      expect(q.solution).toBe(folds ? 'yes' : 'no');
      expect(foldNet3D(rects).ok).toBe(folds);
      expect(Boolean(q.foldReveal)).toBe(folds);
      expect(q.net!.grid).toBeUndefined();
    });
    expect(verdicts).toEqual(new Set(['yes', 'no']));
  });

  it('select all: exactly the nets that really fold are the answer', () => {
    each(fam('cubeNetPick'), (q) => {
      const nets = rectsOfOption(q);
      const right = q.response.type === 'multi' ? q.response.options.filter((_, i) => foldedFaces(nets[i]) !== null).map((o) => o.id) : [];
      expect(decodeIds(q.solution).sort()).toEqual(right.sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(right.length).toBeLessThan(nets.length);
      expect(q.evaluate(right.slice(1).join(',')).correct).toBe(false);
    });
  });

  it('why not: a block of four squares, or two squares on one face, matching what the validator says; wrong reasons are false for the net', () => {
    const reasons = new Set<string>();
    each(fam('netWhyNot'), (q) => {
      const rects = q.net!.rects;
      expect(foldedFaces(rects)).toBeNull();
      const d = diagnoseNet(rects, [1, 1, 1]);
      reasons.add(q.solution);
      expect(q.solution).toBe(d.fault === 'conflict' ? 'block' : 'twoSame');
      expect(q.evaluate('folds').correct).toBe(false);
      expect(q.evaluate('notSix').correct).toBe(false);
      expect(rects).toHaveLength(6);
      expect(hasBlock(rects.map((r) => [r.x, r.y] as [number, number]))).toBe(d.fault === 'conflict');
    });
    expect(reasons).toEqual(new Set(['block', 'twoSame']));
  });
});

describe('G4G-07 coloured cubes', () => {
  const colorsOf = (q: Geo4Question) => q.net!.colors as (NetColor | null)[];

  it('opposite colour: the answer is the colour on the opposite face of the real 3D fold', () => {
    each(fam('colorOpposite'), (q) => {
      const colors = colorsOf(q) as NetColor[];
      expect(new Set(colors).size).toBe(6);
      const coloring = coloringOfNet(q.net!.rects, colors)!;
      const asked = NET_COLORS.find((c) => colors.includes(c) && q.promptParams!.c === `i18n:solids.net.color.${c}`)!;
      expect(q.solution).toBe(oppositeColor(coloring, asked));
      expect(q.foldReveal).toBeDefined();
      for (const c of NET_COLORS) if (c !== asked && c !== q.solution) expect(q.evaluate(c).correct).toBe(false);
    });
  });

  it('shared colours: the hidden panel and the panel opposite it are the same colour; the answer is that colour', () => {
    each(fam('colorPairs'), (q) => {
      const rects = q.net!.rects;
      const faces = foldedFaces(rects)!;
      const hidden = q.net!.unknown!;
      const full = q.foldReveal!.colors as NetColor[];
      const opposite = faces.indexOf(faces[hidden][0] + (faces[hidden][1] === '+' ? '-' : '+'));
      expect(full[opposite]).toBe(full[hidden]);
      expect(q.solution).toBe(full[hidden]);
      expect(colorsOf(q)[hidden]).toBeNull();
      // each colour is on exactly the two opposite faces
      for (const c of new Set(full)) expect(full.filter((x) => x === c)).toHaveLength(2);
    });
  });

  it('the colour on the right: one colour fits in every way of turning the cube; its mirror is refused, with its own explanation', () => {
    let mirrorsExplained = 0;
    each(fam('colorCorner'), (q) => {
      const colors = colorsOf(q) as NetColor[];
      const coloring = coloringOfNet(q.net!.rects, colors)!;
      const { top, front } = q.corner!;
      const fits = NET_COLORS.filter((c) => c !== top && c !== front && showsCorner(coloring, { top: top!, front: front!, right: c }));
      expect(fits).toEqual([q.solution]);
      expect(q.corner!.right).toBeNull();
      const left = oppositeColor(coloring, q.solution);
      expect(q.evaluate(left).correct).toBe(false);
      expect(q.evaluate(left).messageKey).toMatch(/mirror$/);
      mirrorsExplained += 1;
      // the colours opposite the top or the front are not even next to them
      expect(q.evaluate(oppositeColor(coloring, top!)).correct).toBe(false);
    });
    expect(mirrorsExplained).toBeGreaterThan(10);
  });

  it('which net: exactly one coloured net shows the cube whichever way it is turned; the others are mirror images or swapped colours', () => {
    each(fam('colorWhichNet'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const corner = { top: q.corner!.top!, front: q.corner!.front!, right: q.corner!.right! };
      const matches = q.response.options.filter((o) => showsCorner(coloringOfNet(o.net!.rects, o.net!.colors as NetColor[])!, corner)).map((o) => o.id);
      expect(matches).toEqual([q.solution]);
      for (const o of q.response.options) expect(new Set(o.net!.colors).size).toBe(6);
      // the nets are different pictures, yet each is a net of a cube
      expect(new Set(q.response.options.map((o) => JSON.stringify(o.net!.rects))).size).toBe(3);
    });
    // all 24 turns of one cube give 24 different corner views, so "any orientation" is really searched
    expect(new Set(cornersOfCube({ 'x+': 'a', 'x-': 'b', 'y+': 'c', 'y-': 'd', 'z+': 'e', 'z-': 'f' }).map((c) => JSON.stringify(c))).size).toBe(24);
  });
});

describe('G4G-07 nets of boxes', () => {
  it('yes or no: the verdict is the stated box, checked by rolling, by the G7A-12 fold and by sides; every kind of break appears', () => {
    const kinds = new Set<string>();
    each(fam('cuboidNetYesNo'), (q) => {
      const dims = dimsOf(q.promptParams!.dims);
      const rects = q.net!.rects;
      const folds = foldsInto(rects, dims, 6);
      expect(q.solution).toBe(folds ? 'yes' : 'no');
      expect(diagnoseNet(rects, dims).ok).toBe(folds);
      expect(checkBoxNet(rects, dims).ok).toBe(folds);
      expect(q.net!.grid).toBe(true);
      expect(overlappingPair(rects)).toBeNull();
      if (!folds) kinds.add(q.evaluate('yes').messageKey.split('.').pop()!);
      else expect(netArea(rects)).toBe(surfaceArea(dims));
      expect(dims.every((d) => d >= 1 && d <= 6)).toBe(true);
    });
    expect([...kinds].sort()).toEqual(['layout', 'mismatch', 'otherBox']);
  });

  it('select all: exactly the nets that fold into the stated box', () => {
    each(fam('cuboidNetPick'), (q) => {
      const dims = dimsOf(q.promptParams!.dims);
      const nets = rectsOfOption(q);
      const right = q.response.type === 'multi' ? q.response.options.filter((_, i) => foldsInto(nets[i], dims, 6)).map((o) => o.id) : [];
      expect(decodeIds(q.solution).sort()).toEqual(right.sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(new Set(nets.map((n) => JSON.stringify(n))).size).toBe(nets.length);
    });
  });

  it('the same box: the right nets are those that fold into the reference box up to the order of the dimensions', () => {
    each(fam('sameBox'), (q) => {
      const reference = q.net!.rects;
      expect(q.net!.caption).toBe('A');
      const refDims = [...(diagnoseNet(reference).dims ?? [])] as Vec;
      const nets = rectsOfOption(q);
      const right = q.response.type === 'multi' ? q.response.options.filter((_, i) => foldsInto(nets[i], refDims, 6)).map((o) => o.id) : [];
      expect(decodeIds(q.solution).sort()).toEqual(right.sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(right.length).toBeLessThan(nets.length);
      // every option is itself a net of some box: the choice is about WHICH box
      for (const net of nets) expect(foldNet3D(net).ok).toBe(true);
    });
  });

  it('the dimensions from a net: the one option that matches the fold, up to order, with repeated dimensions', () => {
    let repeated = 0;
    each(fam('inferDims'), (q) => {
      if (q.response.type !== 'choice') throw new Error('choice');
      const fold = foldNet3D(q.net!.rects);
      expect(fold.ok).toBe(true);
      const matching = q.response.options.filter((o) => sameDims(dimsOf(o.label), fold.dims!));
      expect(matching.map((o) => o.id)).toEqual([q.solution]);
      if (new Set(fold.dims).size < 3) repeated += 1;
      expect(q.foldReveal).toBeDefined();
    });
    expect(repeated).toBeGreaterThan(0);
  });

  it('the surface from a net: all the squares of the net, equal to counting the unit squares of the box', () => {
    each(fam('netSurface'), (q) => {
      const fold = foldNet3D(q.net!.rects);
      expect(fold.ok).toBe(true);
      expect(Number(q.solution)).toBe(surfaceByUnitSquares(fold.dims as Vec));
      expect(Number(q.solution)).toBe(netArea(q.net!.rects));
    });
  });

  it('open box (five panels): the answer is the set of nets whose five panels fold into five faces of the box', () => {
    each(fam('openBoxNet'), (q) => {
      const dims = dimsOf(q.promptParams!.dims);
      const nets = rectsOfOption(q);
      expect(nets.every((n) => n.length === 5)).toBe(true);
      const right = q.response.type === 'multi' ? q.response.options.filter((_, i) => foldsInto(nets[i], dims, 5)).map((o) => o.id) : [];
      expect(decodeIds(q.solution).sort()).toEqual(right.sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(right.length).toBeLessThan(nets.length);
      // five panels are never a closed box
      for (const net of nets) expect(diagnoseNet(net, dims).fault).toBe('count');
    });
  });
});

describe('G4G-07 completing nets: every completion that folds is accepted', () => {
  /** Chooses places in every possible way and compares the question's verdict with an independent 3D fold. */
  const checkAllCompletions = (q: Geo4Question, dims: Vec, k: number): { good: number; reference: number } => {
    if (q.response.type !== 'netslots') throw new Error('netslots');
    const partial = q.net!.rects;
    const slots = q.response.slots;
    let good = 0;
    const walk = (from: number, chosen: string[]) => {
      if (chosen.length === k) {
        const rects = [...partial, ...chosen.map((id) => slots.find((s) => s.id === id)!.rect)];
        const independent = foldsInto(rects, dims, 6);
        expect(q.evaluate(chosen.join(',')).correct, `${q.id} ${chosen.join(' ')}`).toBe(independent);
        if (independent) good += 1;
        return;
      }
      for (let i = from; i < slots.length; i += 1) walk(i + 1, [...chosen, slots[i].id]);
    };
    walk(0, []);
    return { good, reference: decodeIds(q.solution).length };
  };

  it('cube nets: the stated solution and every other completion that folds are right, the rest are explained', () => {
    let several = 0;
    each(fam('completeCube'), (q, level) => {
      if (q.response.type !== 'netslots') throw new Error('netslots');
      const k = q.response.pick;
      expect(k).toBe(decodeIds(q.solution).length);
      if (level === 'basic') expect(k).toBe(1);
      expect(netConnected(q.net!.rects)).toBe(true);
      const { good } = checkAllCompletions(q, [1, 1, 1], k);
      expect(good).toBeGreaterThanOrEqual(1);
      if (good >= 2) several += 1;
      // wrong count is its own message
      expect(q.evaluate('').messageKey).toMatch(/count$/);
      expect(q.foldReveal!.rects).toHaveLength(6);
    });
    expect(several).toBeGreaterThan(5);
  });

  it('box nets with sized panels: places carry sizes, and any placement that folds into the box is right', () => {
    each(fam('completeCuboid'), (q) => {
      if (q.response.type !== 'netslots') throw new Error('netslots');
      const dims = dimsOf(q.promptParams!.dims);
      const k = q.response.pick;
      const { good } = checkAllCompletions(q, dims, k);
      expect(good).toBeGreaterThanOrEqual(1);
      expect(q.net!.grid).toBe(true);
      for (const slot of q.response.slots) expect([slot.rect.w, slot.rect.h].every((d) => dims.includes(d))).toBe(true);
      expect(q.response.slots).toEqual(slotCandidates(q.net!.rects, [...new Set(dims)]));
    });
  });

  it('the net being completed is shown without the fold: the fold (reveal) is only the reference net', () => {
    each(fam('completeCube'), (q) => {
      expect(q.net!.rects.length).toBeLessThan(6);
      expect(q.foldReveal!.rects.length).toBe(6);
    });
  });
});

describe('G4G-07 copy', () => {
  it('Hebrew and English have the same keys and the same placeholders', () => {
    const only = (map: Record<string, string>) => Object.keys(map).filter((k) => k.startsWith('geometry4.nets') || k.startsWith('solids.net'));
    expect(only(HE).sort()).toEqual(only(EN).sort());
    for (const key of only(EN)) {
      expect(placeholders(HE[key]), key).toEqual(placeholders(EN[key]));
      expect(EN[key].trim()).not.toBe('');
      expect(HE[key].trim()).not.toBe('');
    }
  });

  it('every key a question uses exists in both languages and every placeholder has a value', () => {
    for (const family of NET_UNIT_FAMILIES) {
      each(family, (q) => {
        const need: { key: string; params: Record<string, unknown> }[] = [{ key: q.promptKey, params: q.promptParams ?? {} }];
        if (q.noteKey) need.push({ key: q.noteKey, params: {} });
        const options = q.response.type === 'choice' || q.response.type === 'multi' ? q.response.options.map((o) => o.id) : [];
        for (const v of ['', '1', 'x', ...options, ...NET_COLORS, q.solution]) {
          const e = q.evaluate(v);
          need.push({ key: e.messageKey, params: e.messageParams ?? {} });
        }
        if (q.response.type === 'choice' || q.response.type === 'multi') for (const o of q.response.options) if (o.labelKey) need.push({ key: o.labelKey, params: {} });
        // names of colours passed as i18n values must exist
        for (const value of Object.values({ ...(q.promptParams ?? {}) })) if (typeof value === 'string' && value.startsWith('i18n:')) need.push({ key: value.slice(5), params: {} });
        for (const { key, params } of need) {
          expect(EN[key], `en ${key}`).toBeTruthy();
          expect(HE[key], `he ${key}`).toBeTruthy();
          for (const p of placeholders(EN[key])) expect(Object.keys(params), `${key} needs ${p}`).toContain(p);
        }
      });
    }
  });

  it('the Hebrew copy uses the book words', () => {
    const text = Object.entries(HE).filter(([k]) => k.startsWith('geometry4.nets') || k.startsWith('solids.net')).map(([, v]) => v).join('\n');
    for (const bad of [/קדקוד/, /מידות/, /תבנית/, /פאות מנוגדות/]) expect(text).not.toMatch(bad);
    expect(text).toMatch(/פריסה/);
  });
});

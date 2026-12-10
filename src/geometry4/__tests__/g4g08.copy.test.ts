import { describe, expect, it } from 'vitest';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { CAPACITY_UNIT_FAMILIES, DENSITY_UNIT_FAMILIES, VOLUME_UNIT_FAMILIES } from '../units/volume/questions';
import { createSeededRandom } from '../../utils/seededRandom';

type Tree = { [key: string]: string | Tree };
const load = (lang: 'en' | 'he'): Tree => {
  const files = import.meta.glob('../../i18n/locales/*/fragments/*.json', { eager: true, import: 'default' }) as Record<string, Tree>;
  const merged: Tree = {};
  const mergeInto = (into: Tree, from: Tree) => {
    for (const [k, v] of Object.entries(from)) {
      if (typeof v === 'string') into[k] = v;
      else mergeInto((into[k] = (into[k] as Tree) ?? {}) as Tree, v);
    }
  };
  for (const [path, tree] of Object.entries(files)) if (path.includes(`/locales/${lang}/`)) mergeInto(merged, tree);
  return merged;
};
const TREES = { en: load('en'), he: load('he') };
const lookup = (tree: Tree, key: string): string | undefined => {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) node = typeof node === 'object' ? node[part] : undefined;
  return typeof node === 'string' ? node : undefined;
};
const placeholders = (s: string): string[] => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });

const checkText = (key: string | undefined, params: Record<string, unknown> | undefined, where: string, problems: string[]) => {
  if (!key) return;
  for (const lang of ['en', 'he'] as const) {
    const text = lookup(TREES[lang], key);
    if (text === undefined) {
      problems.push(`${where}: ${key} missing in ${lang}`);
      continue;
    }
    for (const name of placeholders(text)) if (!params || !(name in params)) problems.push(`${where}: ${key} (${lang}) needs {{${name}}}`);
  }
  // an i18n: value in the params must resolve too
  for (const v of Object.values(params ?? {})) if (typeof v === 'string' && v.startsWith('i18n:') && lookup(TREES.en, v.slice(5)) === undefined) problems.push(`${where}: param ${v} missing`);
};

const WRONG = ['', '0', '1', '7', '12345', '1,1,1', '2,3,4', '0;0', 'zz'];

describe('the copy checker itself', () => {
  it('finds real keys and notices a missing one', () => {
    expect(lookup(TREES.en, 'solids.unit.cm3')).toBe('cm³');
    expect(lookup(TREES.he, 'geometry4.density.material.gold')).toBe('זהב');
    expect(lookup(TREES.en, 'geometry4.volume.nope')).toBeUndefined();
    const problems: string[] = [];
    checkText('geometry4.volume.ui.cell', { row: 1 }, 'probe', problems);
    expect(problems.length).toBeGreaterThan(0);
  });
});

describe.each([
  { name: 'volume', families: VOLUME_UNIT_FAMILIES },
  { name: 'capacity', families: CAPACITY_UNIT_FAMILIES },
  { name: 'density', families: DENSITY_UNIT_FAMILIES },
])('G4G-08 $name copy', ({ families }) => {
  it('every prompt, note, option and feedback key exists in English and Hebrew, with every placeholder given', () => {
    const problems: string[] = [];
    for (const family of families) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 25; seed += 1) {
          const q = make(family, seed, level);
          const where = `${family.family} ${level} ${seed}`;
          checkText(q.promptKey, q.promptParams, where, problems);
          checkText(q.noteKey, q.promptParams, `${where} note`, problems);
          const options = q.response.type === 'choice' || q.response.type === 'multi' ? q.response.options : [];
          for (const o of options) {
            if (o.labelKey) checkText(o.labelKey, {}, `${where} option`, problems);
            if (o.unit) checkText(o.unit, {}, `${where} unit`, problems);
          }
          for (const answer of [q.solution, ...WRONG]) {
            const e = q.evaluate(answer);
            checkText(e.messageKey, e.messageParams, `${where} feedback ${JSON.stringify(answer)}`, problems);
          }
        }
      }
    }
    expect([...new Set(problems)].slice(0, 40)).toEqual([]);
  });
});

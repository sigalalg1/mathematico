import { describe, expect, it } from 'vitest';
import he from '../../i18n/locales/he/fragments/geometry4.g4g04.json';
import en from '../../i18n/locales/en/fragments/geometry4.g4g04.json';
import heArea from '../../i18n/locales/he/fragments/geometry4.g4g03.json';
import enArea from '../../i18n/locales/en/fragments/geometry4.g4g03.json';
import heCommon from '../../i18n/locales/he/fragments/geometry4.common.json';
import enCommon from '../../i18n/locales/en/fragments/geometry4.common.json';
import { GEO4_DIFFICULTIES, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIES } from '../units/perimeter/questions';
import { createSeededRandom } from '../../utils/seededRandom';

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

const HE = { ...flatten(heCommon as Tree), ...flatten(heArea as Tree), ...flatten(he as Tree) };
const EN = { ...flatten(enCommon as Tree), ...flatten(enArea as Tree), ...flatten(en as Tree) };
const MINE_HE = flatten(he as Tree);
const MINE_EN = flatten(en as Tree);
const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();

const make = (family: Geo4Family, seed: number, level: (typeof GEO4_DIFFICULTIES)[number]): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty: level, index: 0, id: `${family.family}-${level}-${seed}` });

/** Every (key, parameters) pair a question can show: the prompt, notes, options, rules, and the feedback for right and wrong answers. */
export function shownKeys(q: Geo4Question): { key: string; params?: Record<string, unknown>; where: string }[] {
  const out: { key: string; params?: Record<string, unknown>; where: string }[] = [{ key: q.promptKey, params: q.promptParams, where: 'prompt' }];
  if (q.noteKey) out.push({ key: q.noteKey, where: 'note' });
  const r = q.response;
  if (r.type === 'choice') for (const o of r.options) if (o.labelKey) out.push({ key: o.labelKey, where: 'option' });
  if (r.type === 'rects') for (const s of r.slots) for (const rule of s.rules ?? []) out.push({ key: rule.key, params: rule.params, where: 'rule' });
  const answers = [q.solution, 'garbage', '', ...(r.type === 'choice' ? r.options.map((o) => o.id) : []), ...(r.type === 'count' ? ['0', '1', '7', '12', '20', '28', '99'] : [])];
  for (const answer of answers) {
    const e = q.evaluate(answer);
    out.push({ key: e.messageKey, params: e.messageParams, where: 'feedback' });
  }
  return out;
}

describe('translations of the Perimeter unit', () => {
  it('he and en have the same keys and placeholders, nothing empty', () => {
    expect(Object.keys(MINE_HE).sort()).toEqual(Object.keys(MINE_EN).sort());
    for (const key of Object.keys(MINE_EN)) {
      expect(MINE_HE[key].trim().length, key).toBeGreaterThan(0);
      expect(MINE_EN[key].trim().length, key).toBeGreaterThan(0);
      expect(placeholders(MINE_HE[key]), key).toEqual(placeholders(MINE_EN[key]));
    }
  });

  it('every key a question can show exists in both languages and every placeholder is given a value', () => {
    const missing = new Set<string>();
    for (const family of FAMILIES) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 40; seed += 1) {
          for (const { key, params, where } of shownKeys(make(family, seed, level))) {
            for (const [lang, dict] of [['he', HE], ['en', EN]] as const) {
              const text = dict[key];
              if (!text) {
                missing.add(`${lang} ${key} ${where}`);
                continue;
              }
              for (const name of placeholders(text)) if (params?.[name] === undefined) missing.add(`${lang} ${key} needs {{${name}}} (${where}, ${family.family})`);
            }
          }
        }
      }
    }
    expect([...missing].sort()).toEqual([]);
  });

  it('values that point at other keys (i18n:...) resolve in both languages', () => {
    const missing = new Set<string>();
    for (const family of FAMILIES) {
      for (const level of family.difficulties) {
        for (let seed = 1; seed <= 30; seed += 1) {
          for (const { params } of shownKeys(make(family, seed, level))) {
            for (const value of Object.values(params ?? {})) {
              if (typeof value === 'string' && value.startsWith('i18n:')) {
                if (!HE[value.slice(5)]) missing.add(`he ${value}`);
                if (!EN[value.slice(5)]) missing.add(`en ${value}`);
              }
            }
          }
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('the lesson and demo keys exist', () => {
    const missing: string[] = [];
    for (const id of ['trace', 'explore', 'rect', 'same', 'join', 'story', 'build']) for (const part of ['title', 'body']) for (const dict of [HE, EN]) if (!dict[`geometry4.perimeter.lesson.${id}.${part}`]) missing.push(`${id}.${part}`);
    expect(missing).toEqual([]);
  });

  it('Hebrew and English name the units correctly', () => {
    expect(HE['geometry4.area.unit.cm2']).toBe('סמ״ר');
    expect(EN['geometry4.area.unit.m2']).toBe('m²');
  });
});

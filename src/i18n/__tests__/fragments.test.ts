import { describe, expect, it } from 'vitest';
import { signedFoundationCopy } from '../../signedNumbers/__tests__/copy';
import i18n from '../index';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leafPaths(value: Json, prefix = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => leafPaths(item, `${prefix}.${i}`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => leafPaths(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

describe('feature copy fragments', () => {
  const en = leafPaths(signedFoundationCopy.en as Json).sort();
  const he = leafPaths(signedFoundationCopy.he as Json).sort();

  it('has the same keys in Hebrew and English', () => {
    expect(he.filter((key) => !en.includes(key))).toEqual([]);
    expect(en.filter((key) => !he.includes(key))).toEqual([]);
  });

  it('has no empty string in either language', () => {
    for (const language of ['en', 'he'] as const) {
      const empty = leafPaths(signedFoundationCopy[language] as Json).filter((path) => {
        const value = i18n.getResource(language, 'translation', path);
        return typeof value === 'string' && value.trim() === '';
      });
      expect(empty).toEqual([]);
    }
  });

  it('is merged into the live translation tree for both languages', () => {
    for (const language of ['en', 'he'] as const) {
      expect(i18n.getResource(language, 'translation', 'signedFoundation.common.check')).toBeTruthy();
      // Existing keys survive the merge.
      expect(i18n.getResource(language, 'translation', 'signedNumbersPage.title')).toBeTruthy();
    }
  });

  it('keeps the same placeholders in both languages', () => {
    const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    for (const path of en) {
      const a = i18n.getResource('en', 'translation', path);
      const b = i18n.getResource('he', 'translation', path);
      if (typeof a === 'string' && typeof b === 'string') expect([path, placeholders(b)]).toEqual([path, placeholders(a)]);
    }
  });
});

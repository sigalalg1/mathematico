import { describe, expect, it } from 'vitest';
import he from '../../i18n/locales/he/fragments/primaryScoreboard.json';
import en from '../../i18n/locales/en/fragments/primaryScoreboard.json';

function leaves(value: unknown, prefix = ''): string[] {
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

describe('scoreboard copy', () => {
  it('has the same keys in Hebrew and English', () => {
    expect(leaves(he).sort()).toEqual(leaves(en).sort());
  });
});

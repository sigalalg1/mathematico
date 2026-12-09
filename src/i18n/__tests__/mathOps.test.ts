import { describe, expect, it } from 'vitest';
import i18n from '../index';
import { DIM_TIMES, angleSign, isGrade7Key, localizeMathOps } from '../mathOps';

const LRI = '⁦';
const PDI = '⁩';

describe('localizeMathOps', () => {
  it('writes the textbook operators in Hebrew: a dot for multiplication, a colon for division', () => {
    expect(localizeMathOps('3 × 8 = 24', 'he')).toBe('3 · 8 = 24');
    expect(localizeMathOps('−18 ÷ 3 = −6', 'he')).toBe('−18 : 3 = −6');
  });

  it('leaves the English copy alone', () => {
    expect(localizeMathOps('3 × 8 ÷ 2', 'en')).toBe('3 × 8 ÷ 2');
    expect(localizeMathOps('∠ABC', 'en')).toBe('∠ABC');
  });

  it('drops the brackets of a negative FIRST factor only', () => {
    expect(localizeMathOps('(−1) × 9', 'he')).toBe('−1 · 9');
    expect(localizeMathOps('(−12) ÷ 4', 'he')).toBe('−12 : 4');
    expect(localizeMathOps('2 × (−3) × (−4)', 'he')).toBe('2 · (−3) · (−4)');
    expect(localizeMathOps('8 − (−1) × 9', 'he')).toBe('8 − (−1) · 9');
    expect(localizeMathOps(`${LRI}(−1)${PDI} × ${LRI}9${PDI}`, 'he')).toBe(`${LRI}−1${PDI} · ${LRI}9${PDI}`);
  });

  it('keeps the brackets of a power base and of a number that is not followed by an operator', () => {
    expect(localizeMathOps('(−2)^2 × 3', 'he')).toBe('(−2)^2 · 3');
    expect(localizeMathOps('(−5) + 3', 'he')).toBe('(−5) + 3');
  });

  it('does not take a sentence colon for a division sign', () => {
    expect(localizeMathOps('שימו לב (−1): זה שלילי', 'he')).toBe('שימו לב (−1): זה שלילי');
  });

  it('keeps the cross of a product of dimensions (4×4×4) and removes the marker in both languages', () => {
    const dims = `4 ${DIM_TIMES} 4 ${DIM_TIMES} 4`;
    expect(localizeMathOps(dims, 'he')).toBe('4 × 4 × 4');
    expect(localizeMathOps(dims, 'en')).toBe('4 × 4 × 4');
  });

  it('writes the angle sign as the book does in Hebrew', () => {
    expect(localizeMathOps('∠ABC = 40°', 'he')).toBe('∡ABC = 40°');
    expect(angleSign('he')).toBe('∡');
    expect(angleSign('en')).toBe('∠');
  });
});

describe('the translation pipeline', () => {
  it('applies the textbook notation to Grade 7 unit copy, interpolated values included', async () => {
    await i18n.changeLanguage('he');
    expect(isGrade7Key('areaUnit.lesson.rect.idea')).toBe(true);
    expect(i18n.t('signedFoundation.roots.intro')).toContain('4 · 4 = 16');
    expect(i18n.t('signedFoundation.roots.intro')).not.toContain('×');
    expect(i18n.t('areaUnit.lesson.rect.idea')).toContain('P_ABCD');
  });

  it('leaves other copy (older games) with × and ÷', async () => {
    await i18n.changeLanguage('he');
    expect(isGrade7Key('decimalPlaceValue.explanation.countUnit')).toBe(false);
    expect(i18n.t('decimalPlaceValue.explanation.countUnit', { number: 8, unit: 2, count: 4 })).toContain('÷');
  });

  it('keeps English copy as it was', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('signedFoundation.roots.intro')).toContain('×');
    expect(i18n.t('signedFoundation.common.counters.label', { positive: 2, negative: 1 })).toContain('blue');
    await i18n.changeLanguage('he');
  });
});

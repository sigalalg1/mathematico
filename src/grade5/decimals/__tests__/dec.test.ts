import { describe, expect, it } from 'vitest';
import { fmtExact, fmtUnits, fractionUnits, parseDecimal, placesOf, reducedFractionText, roundUnits } from '../dec';

describe('exact decimals', () => {
  it('formats thousandths with the requested places and refuses a number that needs more', () => {
    expect(fmtUnits(2750, 2)).toBe('2.75');
    expect(fmtUnits(300, 2)).toBe('0.30');
    expect(fmtUnits(13000, 0)).toBe('13');
    expect(fmtUnits(1, 3)).toBe('0.001');
    expect(() => fmtUnits(2755, 2)).toThrow();
    expect(fmtExact(500)).toBe('0.5');
    expect(placesOf(2750)).toBe(2);
  });

  it('reads typed answers: point or comma, Arabic-Indic digits, a percent sign, and equal values', () => {
    expect(parseDecimal('0.5')).toBe(500);
    expect(parseDecimal('0,50')).toBe(500);
    expect(parseDecimal('.5')).toBe(500);
    expect(parseDecimal(' 25% ')).toBe(25000);
    expect(parseDecimal('٣٫٢٥')).toBe(3250);
    expect(parseDecimal('12')).toBe(12000);
    for (const bad of ['', '.', 'a', '1.2.3', '0.1234', '1e3', '-1', '1234567']) expect(parseDecimal(bad), bad).toBeNull();
  });

  it('converts fractions exactly and rounds halves up', () => {
    expect(fractionUnits('3/4')).toBe(750);
    expect(fractionUnits('1 3/8')).toBe(1375);
    expect(fractionUnits('1/3')).toBeNull();
    expect(reducedFractionText(45, 100)).toBe('9/20');
    expect(reducedFractionText(150, 100)).toBe('1 1/2');
    expect(roundUnits(7500, 1000)).toBe(8000);
    expect(roundUnits(2870, 100)).toBe(2900);
    expect(roundUnits(2849, 100)).toBe(2800);
  });
});

import { describe, expect, it } from 'vitest';
import { isDivisionOf, isFamilyDivision, isMultiplicationOf, parseSentence } from '../sentence';

describe('parseSentence', () => {
  it('reads the usual spellings of times, divide and minus', () => {
    expect(parseSentence('3 × 4')).toEqual({ left: 3, op: '×', right: 4, result: null });
    expect(parseSentence('3x4')).toEqual({ left: 3, op: '×', right: 4, result: null });
    expect(parseSentence(' 3 X 4 = 12 ')).toEqual({ left: 3, op: '×', right: 4, result: 12 });
    expect(parseSentence('3*4')?.op).toBe('×');
    expect(parseSentence('12 : 3')?.op).toBe('÷');
    expect(parseSentence('12/3 = 4')).toEqual({ left: 12, op: '÷', right: 3, result: 4 });
    expect(parseSentence('9 - 4')?.op).toBe('−');
    expect(parseSentence('٣ × ٤')).toEqual({ left: 3, op: '×', right: 4, result: null });
  });

  it('rejects text that is not a number sentence', () => {
    for (const bad of ['', '3', '3 ×', '× 4', 'abc', '3 × 4 × 5', '3 4', '3 × 4 =', '1.5 × 2', '-3 × 4', '3 × 4 = x']) {
      expect(parseSentence(bad), bad).toBeNull();
    }
  });
});

describe('graders', () => {
  it('accepts a multiplication in either order, with or without a right result, and nothing else', () => {
    expect(isMultiplicationOf('3 × 4', 3, 4)).toBe(true);
    expect(isMultiplicationOf('4 x 3', 3, 4)).toBe(true);
    expect(isMultiplicationOf('3 × 4 = 12', 3, 4)).toBe(true);
    expect(isMultiplicationOf('3 × 4 = 13', 3, 4)).toBe(false);
    expect(isMultiplicationOf('3 + 4', 3, 4)).toBe(false);
    expect(isMultiplicationOf('3 × 5', 3, 4)).toBe(false);
    expect(isMultiplicationOf('nonsense', 3, 4)).toBe(false);
  });

  it('keeps the order of a division', () => {
    expect(isDivisionOf('12 ÷ 3', 12, 3)).toBe(true);
    expect(isDivisionOf('12 : 3 = 4', 12, 3)).toBe(true);
    expect(isDivisionOf('12/3', 12, 3)).toBe(true);
    expect(isDivisionOf('3 ÷ 12', 12, 3)).toBe(false);
    expect(isDivisionOf('12 ÷ 4', 12, 3)).toBe(false);
    expect(isDivisionOf('12 ÷ 3 = 5', 12, 3)).toBe(false);
  });

  it('accepts either division of a fact family, but only as a whole equation', () => {
    expect(isFamilyDivision('12 ÷ 3 = 4', 3, 4)).toBe(true);
    expect(isFamilyDivision('12 : 4 = 3', 3, 4)).toBe(true);
    expect(isFamilyDivision('12 ÷ 3', 3, 4)).toBe(false);
    expect(isFamilyDivision('12 ÷ 3 = 3', 3, 4)).toBe(false);
    expect(isFamilyDivision('12 ÷ 5 = 4', 3, 4)).toBe(false);
    expect(isFamilyDivision('3 × 4 = 12', 3, 4)).toBe(false);
  });
});

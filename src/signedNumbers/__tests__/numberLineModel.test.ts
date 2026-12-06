import { describe, expect, it } from 'vitest';
import { r, rat, formatRational } from '../rational';
import {
  anchorsDetermineScale,
  containsValue,
  fractionAlong,
  hasZeroTick,
  inferStep,
  intervalCount,
  isConsistentLabelling,
  isOnTick,
  isValidScale,
  isWithinTolerance,
  labelStride,
  labeledIndices,
  snapFraction,
  snapToInterval,
  tickAt,
  tickIndexOf,
  tickValues,
  valueAtFraction,
  type LineScale,
} from '../numberLineModel';

const scale = (min: string, max: string, step: string): LineScale => ({ min: r(min), max: r(max), step: r(step) });

describe('scales and ticks', () => {
  it('counts intervals exactly, including decimal and fractional steps', () => {
    expect(intervalCount(scale('-5', '5', '1'))).toBe(10);
    expect(intervalCount(scale('-3', '3', '0.5'))).toBe(12);
    expect(intervalCount(scale('-1', '1', '1/4'))).toBe(8);
    expect(intervalCount(scale('-10', '10', '5'))).toBe(4);
  });

  it('rejects a step that does not divide the span, or a non-positive step', () => {
    expect(isValidScale(scale('-5', '5', '3'))).toBe(false);
    expect(isValidScale(scale('0', '5', '0'))).toBe(false);
    expect(isValidScale({ min: rat(5), max: rat(-5), step: rat(1) })).toBe(false);
  });

  it('puts every tick on its true value with no drift', () => {
    const values = tickValues(scale('-1', '1', '0.1')).map((value) => formatRational(value));
    expect(values).toHaveLength(21);
    expect(values[0]).toBe('-1');
    expect(values[10]).toBe('0');
    expect(values[13]).toBe('0.3');
    expect(values[20]).toBe('1');
  });

  it('finds the tick of a value, and null between ticks or off the line', () => {
    const s = scale('-4', '4', '0.5');
    expect(tickIndexOf(s, r('-4'))).toBe(0);
    expect(tickIndexOf(s, r('0'))).toBe(8);
    expect(tickIndexOf(s, r('-2.5'))).toBe(3);
    expect(tickIndexOf(s, r('0.25'))).toBeNull();
    expect(tickIndexOf(s, r('5'))).toBeNull();
    expect(isOnTick(s, r('3.5'))).toBe(true);
    expect(formatRational(tickAt(s, 3))).toBe('-2.5');
  });

  it('knows whether zero is a tick', () => {
    expect(hasZeroTick(scale('-4', '4', '2'))).toBe(true);
    expect(hasZeroTick(scale('-3', '5', '2'))).toBe(false);
    expect(containsValue(scale('-3', '5', '2'), r('0'))).toBe(true);
  });
});

describe('coordinates and snapping', () => {
  const s = scale('-5', '5', '1');

  it('maps values to a fraction of the line and back', () => {
    expect(fractionAlong(s, rat(-5))).toBe(0);
    expect(fractionAlong(s, rat(0))).toBe(0.5);
    expect(fractionAlong(s, rat(5))).toBe(1);
    expect(fractionAlong(s, r('2.5'))).toBeCloseTo(0.75);
    expect(valueAtFraction(s, 0.75)).toBeCloseTo(2.5);
  });

  it('keeps negatives left of zero and positives right of it, increasing left to right', () => {
    const fractions = [-5, -3, -1, 0, 2, 5].map((n) => fractionAlong(s, rat(n)));
    expect([...fractions].sort((a, b) => a - b)).toEqual(fractions);
    expect(fractionAlong(s, rat(-1))).toBeLessThan(fractionAlong(s, rat(0)));
    expect(fractionAlong(s, rat(1))).toBeGreaterThan(fractionAlong(s, rat(0)));
  });

  it('snaps to the nearest tick, clamps at the ends, and never lands on -0', () => {
    expect(snapToInterval(s, 2.4)).toEqual(rat(2));
    expect(snapToInterval(s, 2.6)).toEqual(rat(3));
    expect(snapToInterval(s, -99)).toEqual(rat(-5));
    expect(snapToInterval(s, 99)).toEqual(rat(5));
    expect(Object.is(snapToInterval(s, -0.2).n, -0)).toBe(false);
    expect(snapToInterval(s, -0.2)).toEqual(rat(0));
  });

  it('snaps to half a tick when the question asks for between-tick answers', () => {
    expect(formatRational(snapToInterval(s, 2.3, r('0.5')))).toBe('2.5');
    expect(formatRational(snapToInterval(s, -2.2, r('0.5')))).toBe('-2');
    expect(formatRational(snapFraction(s, 0.64, r('0.5')))).toBe('1.5');
    expect(formatRational(snapFraction(s, -3, r('0.5')))).toBe('-5');
  });

  it('snaps on fractional scales exactly', () => {
    const thirds = scale('-1', '1', '1/3');
    expect(snapToInterval(thirds, 0.31)).toEqual(r('1/3'));
    expect(snapToInterval(thirds, -0.7)).toEqual(r('-2/3'));
  });

  it('checks approximate placement against a tolerance in value units', () => {
    expect(isWithinTolerance(r('2'), r('2.5'), r('0.5'))).toBe(true);
    expect(isWithinTolerance(r('1.5'), r('2.5'), r('0.5'))).toBe(false);
    expect(isWithinTolerance(r('2.5'), r('2.5'), rat(0))).toBe(true);
  });
});

describe('labels and partial labelling', () => {
  const s = scale('-5', '5', '1');

  it('lists labelled tick indices, ignoring duplicates and out-of-range ones', () => {
    expect(labeledIndices(s, { kind: 'all' })).toHaveLength(11);
    expect(labeledIndices(s, { kind: 'some', indices: [10, 0, 5, 5, 99, -1] })).toEqual([0, 5, 10]);
  });

  it('thins labels only when they would collide', () => {
    expect(labelStride(11, 600, 40)).toBe(1);
    expect(labelStride(41, 600, 40)).toBeGreaterThan(1);
    expect(labelStride(21, 300, 40)).toBeGreaterThanOrEqual(3);
    expect(labelStride(1, 300, 40)).toBe(1);
  });

  it('says when a partial labelling still fixes the scale', () => {
    expect(anchorsDetermineScale(s, { kind: 'some', indices: [2, 8] }, false)).toBe(true);
    expect(anchorsDetermineScale(s, { kind: 'some', indices: [8] }, false)).toBe(false);
    expect(anchorsDetermineScale(s, { kind: 'some', indices: [8] }, true)).toBe(true); // zero + one label
    expect(anchorsDetermineScale(s, { kind: 'some', indices: [5] }, true)).toBe(false); // the one label IS zero
  });

  it('infers the scale from two labelled ticks', () => {
    expect(inferStep(r('-4'), 0, r('2'), 3)).toEqual(rat(2));
    expect(inferStep(r('1'), 2, r('2.5'), 5)).toEqual(r('0.5'));
    expect(inferStep(r('2'), 0, r('-4'), 3)).toBeNull(); // values fall as ticks rise: not a line that points right
    expect(inferStep(r('2'), 3, r('-4'), 0)).toEqual(rat(2)); // same labels read the other way round
    expect(inferStep(r('1'), 2, r('5'), 2)).toBeNull();
  });

  it('does not let "the fourth tick" mean 4 unless the scale says so', () => {
    const halves = scale('0', '5', '0.5');
    expect(formatRational(tickAt(halves, 4))).toBe('2');
    const fives = scale('0', '50', '5');
    expect(formatRational(tickAt(fives, 4))).toBe('20');
  });

  it('judges a labelling consistent only when equal spacing means equal steps, increasing', () => {
    expect(isConsistentLabelling([r('-4'), r('-2'), r('0'), r('2'), r('4')])).toBe(true);
    expect(isConsistentLabelling([r('-4'), r('-2'), r('0'), r('3'), r('4')])).toBe(false);
    expect(isConsistentLabelling([r('4'), r('2'), r('0')])).toBe(false);
    expect(isConsistentLabelling([r('0.5'), r('1'), r('1.5')])).toBe(true);
    expect(isConsistentLabelling([r('7')])).toBe(true);
  });
});

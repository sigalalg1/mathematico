import { describe, expect, it } from 'vitest';
import { areOpposite, arcMiddle, between, figureProblems, labelSpots, measure, norm360, shownArcs, transformFigure, type AngleFigure } from '../angles/angleModel';
import { isLinearPair } from '../units/angleLinearQuestions';
import { isVertical } from '../units/angleVerticalQuestions';

const fan = (degrees: number[], arcs: AngleFigure['arcs'] = [], extra: Partial<AngleFigure> = {}): AngleFigure => ({
  vertex: 'O',
  rays: degrees.map((deg, index) => ({ id: 'ABCDEFG'[index], deg })),
  arcs,
  ...extra,
});

describe('the angle model', () => {
  it('measures the smaller angle, with wraparound at 0 and 360', () => {
    expect(between(350, 10)).toBe(20);
    expect(between(10, 350)).toBe(20);
    expect(between(0, 359)).toBe(1);
    expect(between(0, 180)).toBe(180);
    expect(between(90, 270)).toBe(180);
    expect(norm360(-10)).toBe(350);
    expect(norm360(720)).toBe(0);
    expect(measure(fan([355, 25]), 'A', 'B')).toBe(30);
  });

  it('boundary sizes: 90 is right, 180 needs an opposite pair, and a hairline angle is too close to read', () => {
    const right = fan([0, 90], [{ from: 'A', to: 'B', value: 90, right: true }]);
    expect(figureProblems(right)).toEqual([]);
    expect(figureProblems(fan([0, 89], [{ from: 'A', to: 'B', value: 89, right: true }]))).toContain('a right-angle mark on a 89 degree angle');
    expect(figureProblems(fan([0, 180]))).toEqual(expect.arrayContaining([expect.stringContaining('straight line that the model does not state')]));
    expect(figureProblems(fan([0, 180], [], { opposite: [['A', 'B']] }))).toEqual([]);
    expect(figureProblems(fan([0, 179], [], { opposite: [['A', 'B']] }))).toEqual(expect.arrayContaining([expect.stringContaining('said to be opposite')]));
    expect(figureProblems(fan([0, 5]))).toEqual(expect.arrayContaining([expect.stringContaining('too close')]));
    expect(figureProblems(fan([0, 12]))).toEqual([]);
  });

  it('a drawing that disagrees with a stated measure is rejected (unless it is marked not to scale)', () => {
    const lying = fan([0, 40], [{ from: 'A', to: 'B', value: 45, label: '45°' }]);
    expect(figureProblems(lying).join()).toContain('says 45 but the drawing measures 40');
    expect(figureProblems({ ...lying, notToScale: true })).toEqual([]);
  });

  it('equal marks must mean equal measures', () => {
    const bad = fan([0, 40, 90], [
      { from: 'A', to: 'B', value: 40, ticks: 1 },
      { from: 'B', to: 'C', value: 50, ticks: 1, level: 1 },
    ]);
    expect(figureProblems(bad).join()).toContain('not all equal');
    const good = fan([0, 40, 80], [
      { from: 'A', to: 'B', value: 40, ticks: 1 },
      { from: 'B', to: 'C', value: 40, ticks: 1 },
    ]);
    expect(figureProblems(good)).toEqual([]);
  });

  it('overlapping sectors must be on different levels, and a given arc may be replaced by its revealed answer', () => {
    const overlap = fan([0, 40, 90], [
      { from: 'A', to: 'B', value: 40 },
      { from: 'A', to: 'C', value: 90 },
    ]);
    expect(figureProblems(overlap).join()).toContain('overlap');
    expect(figureProblems({ ...overlap, arcs: [overlap.arcs[0], { ...overlap.arcs[1], level: 1 }] })).toEqual([]);
    const asked = fan([0, 40, 90], [{ from: 'A', to: 'C', value: 90, label: '?', level: 1 }], {
      reveal: [{ from: 'A', to: 'C', value: 90, label: '90°', level: 1 }],
    });
    expect(figureProblems(asked)).toEqual([]);
    expect(shownArcs(asked, false)[0].label).toBe('?');
    expect(shownArcs(asked, true).map((arc) => arc.label)).toEqual(['90°']);
  });

  it('turning and mirroring a figure keeps every measure and every opposite pair', () => {
    const base = fan([0, 40, 180, 220], [{ from: 'A', to: 'B', value: 40 }, { from: 'C', to: 'D', value: 40 }], { opposite: [['A', 'C'], ['B', 'D']] });
    for (const rotation of [0, 1, 90, 179, 180, 271, 359]) {
      for (const mirror of [false, true]) {
        const moved = transformFigure(base, rotation, mirror);
        expect(figureProblems(moved), `${rotation} ${mirror}`).toEqual([]);
        expect(measure(moved, 'A', 'B')).toBeCloseTo(40, 9);
        expect(measure(moved, 'C', 'D')).toBeCloseTo(40, 9);
        expect(areOpposite(moved, 'B', 'D')).toBe(true);
        expect(measure(moved, 'A', 'C')).toBeCloseTo(180, 9);
      }
    }
  });

  it('arc middles and label places lie inside the sector, at wraparound too', () => {
    const wrap = fan([350, 30], [{ from: 'A', to: 'B', value: 40, label: '40°' }]);
    expect(arcMiddle(wrap, wrap.arcs[0])).toBeCloseTo(10, 9);
    const [spot] = labelSpots(wrap);
    expect(Math.hypot(spot.x, spot.y)).toBeGreaterThan(24);
    const straight = fan([0, 90, 180], [{ from: 'A', to: 'C', value: 180, through: 'B' }], { opposite: [['A', 'C']] });
    expect(arcMiddle(straight, straight.arcs[0])).toBeCloseTo(90, 9);
    const below = fan([0, 270, 180], [{ from: 'A', to: 'C', value: 180, through: 'B' }], { opposite: [['A', 'C']] });
    expect(arcMiddle(below, below.arcs[0])).toBeCloseTo(270, 9);
  });

  it('labels that would collide are reported', () => {
    const crowded = fan([0, 40], [
      { from: 'A', to: 'B', value: 40, label: '40°', level: 0 },
      { from: 'A', to: 'B', value: 40, label: '4°', level: 1 },
    ]);
    expect(figureProblems(crowded).join()).toContain('collide');
  });
});

describe('linear pairs and vertical angles are defined by rays', () => {
  // Line A-C and line B-D cross; E is an extra ray.
  const cross = fan([0, 60, 180, 240, 100], [], { opposite: [['A', 'C'], ['B', 'D']] });
  it('a linear pair: a common arm and opposite other arms', () => {
    expect(isLinearPair(cross, ['A', 'B'], ['B', 'C'])).toBe(true);
    expect(isLinearPair(cross, ['B', 'C'], ['C', 'D'])).toBe(true);
    expect(isLinearPair(cross, ['A', 'B'], ['C', 'D'])).toBe(false);
    expect(isLinearPair(cross, ['A', 'B'], ['A', 'B'])).toBe(false);
    // Adjacent through an extra ray, but the other arms are not opposite rays.
    expect(isLinearPair(cross, ['A', 'E'], ['E', 'B'])).toBe(false);
  });

  it('two angles that add to 180 without a common arm are not a linear pair', () => {
    const apart = fan([0, 70, 180, 290], [], { opposite: [['A', 'C']] });
    expect(measure(apart, 'A', 'B') + measure(apart, 'C', 'D')).toBe(180);
    expect(isLinearPair(apart, ['A', 'B'], ['C', 'D'])).toBe(false);
  });

  it('vertical angles: each arm of one is opposite an arm of the other, and they are equal', () => {
    expect(isVertical(cross, ['A', 'B'], ['C', 'D'])).toBe(true);
    expect(isVertical(cross, ['B', 'C'], ['D', 'A'])).toBe(true);
    expect(isVertical(cross, ['A', 'B'], ['B', 'C'])).toBe(false);
    expect(measure(cross, 'A', 'B')).toBe(measure(cross, 'C', 'D'));
    // Only one full line: not vertical, even if the angles look equal.
    const oneLine = fan([0, 60, 180, 242], [], { opposite: [['A', 'C']] });
    expect(isVertical(oneLine, ['A', 'B'], ['C', 'D'])).toBe(false);
  });

  it('the perpendicular case: all four angles are right angles', () => {
    const perpendicular = fan([0, 90, 180, 270], [], { opposite: [['A', 'C'], ['B', 'D']] });
    for (const pair of [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']]) expect(measure(perpendicular, pair[0], pair[1])).toBe(90);
    expect(isVertical(perpendicular, ['A', 'B'], ['C', 'D'])).toBe(true);
    expect(isLinearPair(perpendicular, ['A', 'B'], ['B', 'C'])).toBe(true);
  });
});

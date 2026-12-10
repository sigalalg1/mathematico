import { describe, expect, it } from 'vitest';
import {
  addVoxel,
  boundingBox,
  boxCells,
  boxWithout,
  countVoxels,
  cuboidDims,
  decodePlan,
  emptyPlan,
  encodePlan,
  hiddenCount,
  isCuboidSolid,
  isSupported,
  layerCounts,
  layerOf,
  planOf,
  planTotal,
  planVoxels,
  removeVoxel,
  stepColumn,
  uniqueVoxels,
  visibleVoxels,
  voxelsOfBox,
  type Voxel,
} from '../index';
import { createSeededRandom } from '../../../utils/seededRandom';
import { randomPlan } from '../voxels';

describe('voxel builder rules (G4G-08)', () => {
  it('counts unique occupied cells: a cell listed twice is one cube', () => {
    const cells: Voxel[] = [[0, 0, 0], [1, 0, 0], [0, 0, 0], [1, 0, 0], [0, 0, 1]];
    expect(countVoxels(cells)).toBe(3);
    expect(uniqueVoxels(cells)).toHaveLength(3);
    expect(addVoxel(cells, [0, 0, 1])).toHaveLength(3);
    expect(addVoxel(cells, [2, 0, 0])).toHaveLength(4);
    expect(removeVoxel(cells, [0, 0, 0])).toHaveLength(2);
    expect(removeVoxel(cells, [9, 9, 9])).toHaveLength(3);
  });

  it('a full box is a cuboid with its dimensions; a missing cube makes it a different solid', () => {
    expect(cuboidDims(boxCells([4, 3, 5]))).toEqual([4, 3, 5]);
    expect(countVoxels(boxCells([4, 3, 5]))).toBe(60);
    expect(isCuboidSolid(boxWithout([3, 3, 3], [[2, 2, 2]]))).toBe(false);
    expect(isCuboidSolid(boxWithout([2, 2, 2], []))).toBe(true);
    // taking away a whole layer leaves a smaller cuboid
    const slab = boxCells([3, 3, 2]).filter((c) => c[2] === 0);
    expect(cuboidDims(slab)).toEqual([3, 3, 1]);
    // an L shape fills only part of its bounding box
    expect(cuboidDims([[0, 0, 0], [1, 0, 0], [0, 1, 0]])).toBeNull();
  });

  it('layers: cubes per layer add up to the total, and the number of layers is the height', () => {
    const cells = boxCells([4, 3, 5]);
    expect(layerCounts(cells)).toEqual([12, 12, 12, 12, 12]);
    expect(layerOf(cells, 2)).toHaveLength(12);
    const stack = planVoxels([[3, 1], [2, 2]]);
    expect(layerCounts(stack)).toEqual([4, 3, 1]);
    expect(layerCounts(stack).reduce((a, b) => a + b, 0)).toBe(8);
  });

  it('hidden cubes: counted in the total even when no face of them can be seen', () => {
    const cells = boxCells([3, 3, 3]);
    for (const yaw of [30, 120, 210, 300]) {
      const view = { yaw, pitch: 25 };
      // from outside a 3 x 3 x 3 cube only the cubes on the outside are seen: the middle one never is
      expect(visibleVoxels(cells, view).length).toBeLessThan(27);
      expect(hiddenCount(cells, view)).toBeGreaterThanOrEqual(1);
      expect(visibleVoxels(cells, view).length + hiddenCount(cells, view)).toBe(27);
    }
    expect(countVoxels(cells)).toBe(27);
  });

  it('the support rule: nothing floats', () => {
    expect(isSupported(planVoxels([[2, 0], [1, 3]]))).toBe(true);
    expect(isSupported([[0, 0, 1]])).toBe(false);
    expect(isSupported([[0, 0, 0], [0, 0, 2]])).toBe(false);
    expect(planOf([[0, 0, 0], [0, 0, 1], [1, 0, 0]], 2, 1)).toEqual([[2, 1]]);
    expect(planOf([[0, 0, 1]], 2, 1)).toBeNull();
    expect(planOf([[5, 0, 0]], 2, 1)).toBeNull();
  });

  it('a plan and its cubes describe the same solid (random stacks)', () => {
    const r = createSeededRandom(8);
    for (let i = 0; i < 40; i += 1) {
      const plan = randomPlan(r, 3, 3, 4);
      const cells = planVoxels(plan);
      expect(countVoxels(cells)).toBe(planTotal(plan));
      expect(planOf(cells, 3, 3)).toEqual(plan);
      expect(isSupported(cells)).toBe(true);
      expect(boundingBox(cells).dims[2]).toBe(Math.max(...plan.flat()));
    }
  });

  it('building by columns: add and remove stay inside the limits and never change the old plan', () => {
    const plan = emptyPlan(3, 2);
    const one = stepColumn(plan, 1, 2, 1, 3);
    expect(plan).toEqual(emptyPlan(3, 2));
    expect(one[1][2]).toBe(1);
    expect(stepColumn(one, 1, 2, -1, 3)).toEqual(emptyPlan(3, 2));
    expect(stepColumn(plan, 0, 0, -1, 3)[0][0]).toBe(0);
    let p = plan;
    for (let i = 0; i < 6; i += 1) p = stepColumn(p, 0, 0, 1, 3);
    expect(p[0][0]).toBe(3);
  });

  it('plan encoding round-trips and rejects anything that is not a grid of heights', () => {
    const plan = [[2, 0, 1], [0, 3, 0]];
    expect(encodePlan(plan)).toBe('2,0,1;0,3,0');
    expect(decodePlan('2,0,1;0,3,0', 3, 2, 3)).toEqual(plan);
    for (const bad of ['', 'x', '2,0;0,3,0', '2,0,1', '2,0,1;0,3,0;1,1,1', '2,0,9;0,3,0', '-1,0,0;0,0,0']) expect(decodePlan(bad, 3, 2, 3)).toBeNull();
  });

  it('agrees with the shared G7A-12 box cubes', () => {
    expect(boxCells([2, 3, 4])).toEqual(voxelsOfBox([2, 3, 4]));
  });
});

import { describe, expect, it } from 'vitest';
import {
  anySixTimesWorks,
  cubeEdgeFromSurface,
  cubeSurface,
  openSurfaceArea,
  pairAreas,
  pairsWithArea,
  sixFaceAreas,
  sixTimesFaceWorks,
  surfaceArea,
  surfaceByUnitSquares,
  surfaceOf,
  type Vec,
} from '../index';
import { rat, toNumber } from '../../../signedNumbers/rational';

describe('surface area of a box (G4G-07)', () => {
  it('the fixtures: 2 x 3 x 4 is 52, the cube with edge 4 is 96, and 486 goes back to edge 9', () => {
    expect(surfaceArea([2, 3, 4])).toBe(52);
    expect(cubeSurface(4)).toBe(96);
    expect(surfaceArea([4, 4, 4])).toBe(96);
    expect(cubeEdgeFromSurface(486)).toBe(9);
    expect(cubeSurface(9)).toBe(486);
  });

  it('agrees with counting every unit square of the solid, for every box up to 6 x 6 x 6', () => {
    for (let a = 1; a <= 6; a += 1) {
      for (let b = a; b <= 6; b += 1) {
        for (let c = b; c <= 6; c += 1) {
          const dims: Vec = [a, b, c];
          expect(surfaceArea(dims), dims.join('x')).toBe(surfaceByUnitSquares(dims));
          expect(sixFaceAreas(dims).reduce((s, x) => s + x, 0)).toBe(surfaceArea(dims));
          expect(rat(surfaceArea(dims))).toEqual(surfaceOf(rat(a), rat(b), rat(c)));
          expect(toNumber(surfaceOf(rat(a), rat(b), rat(c)))).toBe(surfaceArea(dims));
        }
      }
    }
  });

  it('every cube edge goes forward and back; a total that is not six squares has no edge', () => {
    for (let e = 1; e <= 30; e += 1) expect(cubeEdgeFromSurface(cubeSurface(e))).toBe(e);
    for (const total of [0, -6, 5, 7, 12, 100, 140, 485, 487, 6.5]) expect(cubeEdgeFromSurface(total)).toBeNull();
    expect(cubeEdgeFromSurface(54)).toBe(3);
  });

  it('six times one face is always right for a cube; for other boxes it is wrong except by coincidence (3 x 4 x 6 is one)', () => {
    for (let e = 1; e <= 12; e += 1) for (const face of [0, 1, 2]) expect(sixTimesFaceWorks([e, e, e], face)).toBe(true);
    expect(anySixTimesWorks([2, 3, 4])).toBe(false);
    expect(anySixTimesWorks([3, 4, 6])).toBe(true);
  });

  it('pairs of opposite faces and a box without a lid', () => {
    expect(pairAreas([2, 3, 4])).toEqual([6, 8, 12]);
    expect(pairsWithArea([2, 2, 3], 4)).toEqual([0]);
    expect(pairsWithArea([2, 2, 3], 6)).toEqual([1, 2]);
    expect(openSurfaceArea([2, 3, 4], 0)).toBe(52 - 6);
    expect(openSurfaceArea([2, 3, 4], 2)).toBe(52 - 12);
  });
});

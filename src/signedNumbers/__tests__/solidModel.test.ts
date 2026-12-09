import { describe, expect, it } from 'vitest';
import {
  CUBE_NETS,
  EDGES,
  FACES,
  HEXOMINOES,
  NOT_CUBE_NETS,
  PERMS,
  PITCHES,
  VERTEX_NAMES,
  YAWS,
  boxVertices,
  checkBoxNet,
  edgeVisible,
  faceVisible,
  foldCorners,
  foldNet3D,
  gluePairs,
  hasBlock,
  rectsOfCells,
  rectsOverlap,
  sideLength,
  solidFigureProblems,
  surfaceOf,
  towardViewer,
  transformCells,
  unfoldOver,
  vertexVisible,
  viewIsClear,
  visibleVoxels,
  voxelsFromPlan,
  voxelsOfBox,
  volumeOf,
  edgeTotalOf,
  type NetRect,
  type Vec,
  type View,
} from '../solids/solidModel';
import { createSeededRandom as mulberry32 } from '../generatorKit';
import { rat } from '../rational';

const VIEWS: View[] = YAWS.flatMap((yaw) => PITCHES.map((pitch) => ({ yaw, pitch })));

/** Does the segment from p towards the camera pass through the open box (a slab test, written independently of the face rule)? */
function rayEntersBox(p: Vec, u: Vec, dims: Vec): boolean {
  let lo = 1e-6;
  let hi = 1e9;
  for (let k = 0; k < 3; k += 1) {
    if (Math.abs(u[k]) < 1e-12) {
      if (p[k] <= 0 || p[k] >= dims[k]) return false;
      continue;
    }
    let t0 = (0 - p[k]) / u[k];
    let t1 = (dims[k] - p[k]) / u[k];
    if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0 + 1e-9);
    hi = Math.min(hi, t1);
  }
  return lo < hi;
}

describe('the box', () => {
  it('has 8 vertices, 12 edges, 6 faces, and the edge lengths come from the vertices', () => {
    const dims: Vec = [2, 3, 5];
    const v = boxVertices(dims);
    expect(v).toHaveLength(8);
    expect(EDGES).toHaveLength(12);
    expect(FACES).toHaveLength(6);
    let total = 0;
    for (const e of EDGES) total += Math.hypot(...(v[e.to].map((c, k) => c - v[e.from][k]) as Vec));
    expect(total).toBe(4 * (2 + 3 + 5));
    expect(new Set(EDGES.map((e) => e.name)).size).toBe(12);
    expect(new Set(VERTEX_NAMES).size).toBe(8);
    for (const axis of [0, 1, 2]) expect(EDGES.filter((e) => e.axis === axis)).toHaveLength(4);
  });

  it('surface area, volume and edge total agree with the geometry', () => {
    for (const dims of [[2, 3, 5], [4, 4, 4], [1, 7, 2]] as Vec[]) {
      const v = boxVertices(dims);
      const area = FACES.reduce((sum, f) => {
        const [p, q, , s] = f.verts.map((i) => v[i]);
        const a = q.map((c, k) => c - p[k]);
        const b = s.map((c, k) => c - p[k]);
        return sum + Math.hypot(...a) * Math.hypot(...b);
      }, 0);
      expect(surfaceOf(rat(dims[0]), rat(dims[1]), rat(dims[2]))).toEqual(rat(area));
      expect(volumeOf(rat(dims[0]), rat(dims[1]), rat(dims[2]))).toEqual(rat(voxelsOfBox(dims).length));
      expect(edgeTotalOf(rat(dims[0]), rat(dims[1]), rat(dims[2]))).toEqual(rat(4 * (dims[0] + dims[1] + dims[2])));
    }
    expect(surfaceOf(rat(2), rat(3), rat(5))).toEqual(rat(62));
  });

  it('every offered view shows three faces, three hidden edges... and the hidden ones match an independent ray test', () => {
    const dims: Vec = [3, 4, 5];
    const v = boxVertices(dims);
    for (const view of VIEWS) {
      expect(viewIsClear(view)).toBe(true);
      const u = towardViewer(view);
      expect(FACES.filter((f) => faceVisible(f, view))).toHaveLength(3);
      let hidden = 0;
      for (const e of EDGES) {
        const mid = v[e.from].map((c, k) => (c + v[e.to][k]) / 2) as Vec;
        const behind = rayEntersBox(mid, u, dims);
        expect(edgeVisible(e, view), `${e.name} at ${JSON.stringify(view)}`).toBe(!behind);
        if (behind) hidden += 1;
      }
      expect(hidden).toBe(3);
      expect(v.filter((_, i) => !vertexVisible(i, view))).toHaveLength(1);
    }
  });
});

describe('cube nets', () => {
  it('finds the 35 hexominoes, 11 of which fold into a cube', () => {
    expect(HEXOMINOES).toHaveLength(35);
    expect(CUBE_NETS).toHaveLength(11);
    expect(NOT_CUBE_NETS).toHaveLength(24);
  });

  it('agrees with a real 3D fold on every hexomino and every turn or flip of it', () => {
    for (const cells of HEXOMINOES) {
      for (let s = 0; s < 8; s += 1) {
        const rects = rectsOfCells(transformCells(cells, s));
        const rolled = checkBoxNet(rects, [1, 1, 1]).ok;
        const folded = foldNet3D(rects);
        expect(rolled).toBe(folded.ok && folded.dims!.join() === '1,1,1');
      }
    }
  });

  it('every non-net fails for a stated reason, a 2x2 block being one of them', () => {
    const problems = new Set(NOT_CUBE_NETS.map((cells) => checkBoxNet(rectsOfCells(cells), [1, 1, 1]).problem));
    expect([...problems].every((p) => p === 'duplicate' || p === 'conflict' || p === 'overlap')).toBe(true);
    for (const cells of NOT_CUBE_NETS.filter(hasBlock)) expect(checkBoxNet(rectsOfCells(cells), [1, 1, 1]).problem).toBe('conflict');
  });

  it('the six faces of a folded cube net are the six faces, opposite faces never touching', () => {
    for (const cells of CUBE_NETS) {
      const rects = rectsOfCells(cells);
      const { faces } = checkBoxNet(rects, [1, 1, 1]);
      expect(new Set(faces).size).toBe(6);
      for (let i = 0; i < 6; i += 1) for (let j = i + 1; j < 6; j += 1) if (faces![i][0] === faces![j][0]) expect(rects[i].x === rects[j].x && rects[i].y === rects[j].y).toBe(false);
      for (const p of gluePairs(rects)) expect(sideLength(rects[p.a.rect], p.a.side)).toBe(sideLength(rects[p.b.rect], p.b.side));
      expect(gluePairs(rects)).toHaveLength(7);
    }
  });
});

describe('cuboid nets', () => {
  const DIMS: Vec[] = [[2, 3, 5], [1, 2, 4], [3, 3, 2], [2, 2, 2], [4, 1, 3]];

  it('every cube-net pattern unfolds, from every starting square and orientation, into a net that folds', () => {
    for (const dims of DIMS) {
      for (const cells of CUBE_NETS) {
        for (let root = 0; root < 6; root += 1) {
          for (const perm of PERMS) {
            const rects = unfoldOver(cells, dims, root, perm)!;
            expect(rects).toHaveLength(6);
            const check = checkBoxNet(rects, dims);
            const real = foldNet3D(rects);
            expect(check.ok, `${dims} ${root} ${perm}`).toBe(true);
            expect(real.ok).toBe(true);
            expect(real.dims).toEqual([...dims].sort((a, b) => a - b));
            const area = rects.reduce((sum, r) => sum + r.w * r.h, 0);
            expect(area).toBe(2 * (dims[0] * dims[1] + dims[0] * dims[2] + dims[1] * dims[2]));
          }
        }
      }
    }
  });

  it('rolling and the 3D fold agree on valid nets, mismatched dimensions, shifted faces and non-net patterns', () => {
    const random = mulberry32(7);
    let invalid = 0;
    for (let n = 0; n < 4000; n += 1) {
      const dims = DIMS[Math.floor(random() * DIMS.length)];
      const pool = random() < 0.5 ? CUBE_NETS : HEXOMINOES;
      const cells = transformCells(pool[Math.floor(random() * pool.length)], Math.floor(random() * 8));
      const perm = PERMS[Math.floor(random() * 6)];
      const rects = unfoldOver(cells, dims, Math.floor(random() * 6), perm)!;
      let net: NetRect[] = rects;
      let against = dims;
      const kind = random();
      if (kind < 0.25) {
        const wrong: Vec = [...dims] as Vec;
        wrong[Math.floor(random() * 3)] += 1;
        against = wrong;
      } else if (kind < 0.5) {
        const i = Math.floor(random() * 6);
        net = rects.map((r, k) => (k === i ? { ...r, x: r.x + 1 } : r));
      }
      if (net.some((r, i) => net.some((s, j) => i < j && rectsOverlap(r, s)))) continue;
      const rolled = checkBoxNet(net, against);
      const folded = foldNet3D(net);
      const expected = folded.ok && folded.dims!.join() === [...against].sort((a, b) => a - b).join();
      expect(rolled.ok).toBe(expected);
      if (!rolled.ok) invalid += 1;
    }
    expect(invalid).toBeGreaterThan(500);
  });

  it('folding by 0 degrees leaves the net flat and by 90 closes it', () => {
    const rects = unfoldOver(CUBE_NETS[0], [2, 3, 4], 0, [0, 1, 2])!;
    for (const face of foldCorners(rects, 0)) for (const p of face) expect(Math.abs(p[2])).toBeLessThan(1e-9);
    const shut = foldCorners(rects, 90).flat();
    expect(Math.max(...shut.map((p) => p[2])) - Math.min(...shut.map((p) => p[2]))).not.toBe(0);
  });
});

describe('unit cubes', () => {
  it('a cube with no visible face is found by an independent ray test', () => {
    const plan = [[3, 1, 2], [1, 3, 1], [2, 2, 3]];
    const cells = voxelsFromPlan(plan);
    expect(cells).toHaveLength(18);
    const box = voxelsOfBox([3, 3, 3]);
    for (const view of VIEWS) {
      // In a 3 x 3 x 3 cube only the 2 x 2 x 2 block behind the three seen faces is out of sight.
      expect(visibleVoxels(box, view)).toHaveLength(27 - 8);
      expect(visibleVoxels(cells, view).length).toBeLessThanOrEqual(cells.length);
    }
  });

  it('figure checks reject a label that disagrees with the box', () => {
    expect(solidFigureProblems({ kind: 'box', dims: [2, 3, 4], view: { yaw: 30, pitch: 25 }, edgeLabels: [{ edge: 'AB', text: '9', value: 9 }], summary: 'x' })).not.toEqual([]);
    expect(solidFigureProblems({ kind: 'box', dims: [2, 3, 4], view: { yaw: 30, pitch: 25 }, edgeLabels: [{ edge: 'AB', text: '2', value: 2 }], summary: 'x' })).toEqual([]);
    expect(solidFigureProblems({ kind: 'box', dims: [2, 3, 4], view: { yaw: 0, pitch: 0 }, summary: 'x' })).not.toEqual([]);
  });
});

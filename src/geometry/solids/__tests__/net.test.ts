import { describe, expect, it } from 'vitest';
import {
  CUBE_NETS,
  CUBE_ROTATIONS,
  HEXOMINOES,
  NOT_CUBE_NETS,
  ALL_FACE_LABELS,
  boxNets,
  boxOfNet,
  checkOpenBoxNet,
  completionFolds,
  coloringOfNet,
  cornersOfCube,
  diagnoseNet,
  foldAngles,
  foldNet3D,
  foldedCorners,
  foldedFaces,
  hasBlock,
  hingeTree,
  mirrorColoring,
  netArea,
  netConnected,
  overlappingPair,
  rectsOfCells,
  rightColorsFor,
  rotateColoring,
  sameCubeUpToRotation,
  sameDims,
  showsCorner,
  slotCandidates,
  slotId,
  surfaceArea,
  touchSide,
  transformCells,
  transformNet,
  type Cell,
  type Coloring,
  type NetRect,
  type Vec,
} from '../index';

/** An independent oracle: roll a die over the squares of the arrangement (cells only, no rectangles, no 3D folding). */
function dieRollsOver(cells: Cell[]): boolean {
  type Die = { top: string; bottom: string; north: string; south: string; east: string; west: string };
  const key = (c: Cell) => `${c[0]},${c[1]}`;
  const at = new Map(cells.map((c, i) => [key(c), i]));
  const states: (Die | undefined)[] = Array(6).fill(undefined);
  states[0] = { top: 'T', bottom: 'B', north: 'N', south: 'S', east: 'E', west: 'W' };
  const queue = [0];
  const roll = (d: Die, dx: number, dy: number): Die => {
    if (dx === 1) return { ...d, bottom: d.east, west: d.bottom, top: d.west, east: d.top };
    if (dx === -1) return { ...d, bottom: d.west, east: d.bottom, top: d.east, west: d.top };
    if (dy === 1) return { ...d, bottom: d.north, south: d.bottom, top: d.south, north: d.top };
    return { ...d, bottom: d.south, north: d.bottom, top: d.north, south: d.top };
  };
  while (queue.length > 0) {
    const i = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = at.get(key([cells[i][0] + dx, cells[i][1] + dy]));
      if (j === undefined) continue;
      const next = roll(states[i]!, dx, dy);
      const had = states[j];
      if (!had) {
        states[j] = next;
        queue.push(j);
      } else if (JSON.stringify(had) !== JSON.stringify(next)) return false; // a cycle that does not close up
    }
  }
  return new Set(states.map((s) => s!.bottom)).size === 6;
}

const SYMMETRIES = [0, 1, 2, 3, 4, 5, 6, 7];

describe('the 35 hexominoes as cube-net fixtures (G4G-07)', () => {
  it('has 35 free hexominoes, 11 that fold into a cube and 24 that do not, and three independent methods agree on every one', () => {
    expect(HEXOMINOES).toHaveLength(35);
    let valid = 0;
    for (const cells of HEXOMINOES) {
      const rects = rectsOfCells(cells);
      const rolling = diagnoseNet(rects, [1, 1, 1]).ok;
      const threeD = foldedFaces(rects) !== null; // really folded in 3D
      const g7 = foldNet3D(rects).ok; // the G7A-12 fold
      const oracle = dieRollsOver(cells); // a die rolled over the cells
      expect(threeD, JSON.stringify(cells)).toBe(rolling);
      expect(g7).toBe(rolling);
      expect(oracle).toBe(rolling);
      if (rolling) valid += 1;
    }
    expect(valid).toBe(11);
    expect(CUBE_NETS).toHaveLength(11);
    expect(NOT_CUBE_NETS).toHaveLength(24);
  });

  it('validity does not change when the net is moved, turned or flipped, in cells or as rectangles', () => {
    for (const cells of HEXOMINOES) {
      const verdict = diagnoseNet(rectsOfCells(cells), [1, 1, 1]).ok;
      for (const s of SYMMETRIES) expect(diagnoseNet(rectsOfCells(transformCells(cells, s)), [1, 1, 1]).ok).toBe(verdict);
      const rects = rectsOfCells(cells);
      for (const quarters of [0, 1, 2, 3]) for (const flip of [false, true]) expect(diagnoseNet(transformNet(rects, quarters, flip), [1, 1, 1]).ok).toBe(verdict);
      const moved = rects.map((r) => ({ ...r, x: r.x + 17, y: r.y - 9 }));
      expect(diagnoseNet(moved, [1, 1, 1]).ok).toBe(verdict);
    }
  });

  it('says why a net fails: an inconsistent cycle exactly when four squares meet at a point, otherwise two squares on one face', () => {
    for (const cells of NOT_CUBE_NETS) {
      const d = diagnoseNet(rectsOfCells(cells), [1, 1, 1]);
      expect(d.ok).toBe(false);
      expect(d.fault).toBe(hasBlock(cells) ? 'conflict' : 'duplicate');
    }
  });
});

describe('what a bad net is told', () => {
  const unit = (x: number, y: number): NetRect => ({ x, y, w: 1, h: 1 });
  it('wrong number of panels, overlap, disconnected', () => {
    expect(diagnoseNet([unit(0, 0), unit(1, 0), unit(2, 0), unit(3, 0), unit(4, 0)], [1, 1, 1]).fault).toBe('count');
    expect(diagnoseNet([unit(0, 0), unit(1, 0), unit(2, 0), unit(3, 0), unit(4, 0), unit(4, 0)], [1, 1, 1])).toMatchObject({ fault: 'overlap', pair: [4, 5] });
    expect(diagnoseNet([unit(0, 0), unit(1, 0), unit(2, 0), unit(3, 0), unit(4, 0), unit(9, 9)], [1, 1, 1]).fault).toBe('disconnected');
  });

  it('a row of six squares: two land on the same face', () => {
    expect(diagnoseNet([0, 1, 2, 3, 4, 5].map((x) => unit(x, 0)), [1, 1, 1]).fault).toBe('duplicate');
    expect(diagnoseNet([0, 1, 2, 3, 4, 5].map((x) => unit(x, 0))).fault).toBe('noBox');
  });

  it('panels of the right areas are not enough: a rotated panel, a stretched panel and a net of another box are refused', () => {
    const dims: Vec = [2, 3, 4];
    for (const net of boxNets(dims).slice(0, 12)) {
      expect(diagnoseNet(net, dims).ok).toBe(true);
      for (let i = 0; i < 6; i += 1) {
        const rotated = net.map((r, j) => (j === i ? { ...r, w: r.h, h: r.w } : r));
        if (rotated[i].w === net[i].w || overlappingPair(rotated) || !netConnected(rotated)) continue;
        // the same six areas, one panel turned: the sides that meet no longer match
        expect(netArea(rotated)).toBe(netArea(net));
        expect(diagnoseNet(rotated, dims).ok).toBe(false);
      }
    }
    // a valid net of 2 x 3 x 5 is not a net of 2 x 3 x 4
    const other = boxNets([2, 3, 5])[0];
    expect(diagnoseNet(other, [2, 3, 4]).ok).toBe(false);
    expect(diagnoseNet(other, [2, 3, 5]).ok).toBe(true);
  });
});

describe('nets of boxes with exact dimensions', () => {
  it.each([[[2, 3, 4]], [[1, 2, 5]], [[2, 2, 3]], [[3, 3, 3]], [[1, 1, 4]]] as [Vec][])('every net of %j folds, three ways, into the same box with the surface area as its area', (dims) => {
    const nets = boxNets(dims);
    expect(nets.length).toBeGreaterThan(5);
    const sorted = [...dims].sort((a, b) => a - b);
    for (const net of nets) {
      const rolling = diagnoseNet(net, dims);
      expect(rolling.ok).toBe(true);
      expect(foldedFaces(net)).not.toBeNull();
      const fold = foldNet3D(net);
      expect(fold.ok).toBe(true);
      expect(fold.dims).toEqual(sorted);
      expect(boxOfNet(net)).toEqual(sorted);
      expect(netArea(net)).toBe(surfaceArea(dims));
      expect(overlappingPair(net)).toBeNull();
    }
  });

  it('different nets of the same box: the dimension triple is the same up to order', () => {
    const a = boxNets([2, 3, 4]);
    const b = boxNets([4, 2, 3]);
    for (const net of [...a, ...b]) expect(sameDims(boxOfNet(net)!, [3, 4, 2])).toBe(true);
    expect(new Set(a.map((n) => JSON.stringify(n))).size).toBe(a.length); // listed once each
    expect(a.length).toBe(b.length);
  });
});

describe('the open mode and the closed mode are separate', () => {
  it('removing a leaf panel of a valid net gives a valid open net; five panels are never a closed box', () => {
    const dims: Vec = [2, 3, 4];
    let seen = 0;
    for (const net of boxNets(dims).slice(0, 25)) {
      for (let i = 0; i < 6; i += 1) {
        const five = net.filter((_, j) => j !== i);
        if (!netConnected(five)) continue;
        const open = checkOpenBoxNet(five, dims);
        expect(open.ok).toBe(true);
        expect(ALL_FACE_LABELS).toContain(open.open);
        expect(diagnoseNet(five, dims).fault).toBe('count');
        seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(20);
    expect(checkOpenBoxNet(boxNets(dims)[0], dims).problem).toBe('notFive');
  });

  it('a five panel net with a wrong panel does not fold even into an open box', () => {
    const dims: Vec = [2, 3, 4];
    const five = boxNets(dims)[0].slice(0, 5);
    const bad = five.map((r, i) => (i === 2 ? { ...r, w: r.w + 1 } : r));
    expect(checkOpenBoxNet(bad, dims).ok).toBe(false);
  });
});

describe('the hinge tree and the fold', () => {
  it('is deterministic, reaches every panel, and folds into the six faces of the box', () => {
    for (const dims of [[2, 3, 4], [1, 1, 1]] as Vec[]) {
      for (const net of boxNets(dims).slice(0, 15)) {
        const tree = hingeTree(net);
        expect(JSON.stringify(hingeTree(net))).toBe(JSON.stringify(tree));
        expect(tree.depth.every((d) => d >= 0)).toBe(true);
        expect(tree.maxDepth).toBeLessThanOrEqual(5);
        // flat at the start: every corner in the plane z = 0 at its place on the page
        const flat = foldedCorners(net, tree, foldAngles(tree, 0));
        flat.forEach((corners, i) => expect(corners.map((p) => [p[0], p[1], p[2]])).toEqual([[net[i].x, net[i].y, 0], [net[i].x + net[i].w, net[i].y, 0], [net[i].x + net[i].w, net[i].y + net[i].h, 0], [net[i].x, net[i].y + net[i].h, 0]]));
        // shut: integer coordinates, a box of the right size, every panel on its own face
        const shut = foldedCorners(net, tree, foldAngles(tree, tree.maxDepth)).flat();
        expect(shut.every((p) => p.every(Number.isInteger))).toBe(true);
        const size = [0, 1, 2].map((k) => Math.max(...shut.map((p) => p[k])) - Math.min(...shut.map((p) => p[k])));
        expect(sameDims(size, dims)).toBe(true);
      }
    }
  });

  it('the outer panels fold after the inner ones, and a net that does not fold has no fold to show', () => {
    const net = boxNets([2, 3, 4])[0];
    const tree = hingeTree(net);
    const half = foldAngles(tree, 0.5);
    tree.depth.forEach((d, i) => {
      if (d === 1) expect(half[i]).toBeLessThan(0);
      if (d >= 2) expect(half[i]).toBe(0);
    });
    expect(foldedFaces(rectsOfCells(NOT_CUBE_NETS[0]))).toBeNull();
  });
});

describe('the 24 rotations of a cube and coloured nets', () => {
  const six = (a: string[]): Coloring => ({ 'x+': a[0], 'x-': a[1], 'y+': a[2], 'y-': a[3], 'z+': a[4], 'z-': a[5] });
  const base = six(['red', 'blue', 'green', 'yellow', 'orange', 'purple']);

  it('has exactly 24 distinct proper rotations; they turn a cube into 24 different cubes and never into its mirror image', () => {
    expect(CUBE_ROTATIONS).toHaveLength(24);
    expect(new Set(CUBE_ROTATIONS.map((r) => JSON.stringify(r))).size).toBe(24);
    const turned = CUBE_ROTATIONS.map((r) => JSON.stringify(rotateColoring(base, r)));
    expect(new Set(turned).size).toBe(24);
    expect(turned).toContain(JSON.stringify(base));
    expect(turned).not.toContain(JSON.stringify(mirrorColoring(base)));
    expect(sameCubeUpToRotation(base, rotateColoring(base, CUBE_ROTATIONS[7]))).toBe(true);
    expect(sameCubeUpToRotation(base, mirrorColoring(base))).toBe(false);
  });

  it('a corner view: 24 views, the mirror image shows none of them, and with the top and the front fixed exactly one colour is on the right', () => {
    const corners = cornersOfCube(base);
    expect(new Set(corners.map((c) => `${c.top}|${c.front}|${c.right}`)).size).toBe(24);
    for (const c of corners) {
      expect(showsCorner(base, c)).toBe(true);
      expect(showsCorner(mirrorColoring(base), c)).toBe(false);
      expect(rightColorsFor(base, c.top, c.front)).toEqual([c.right]);
    }
  });

  it('folding a flipped net gives the mirror image of the folded cube (the 3D fold and the net transforms agree on handedness)', () => {
    for (const cells of CUBE_NETS) {
      const rects = rectsOfCells(cells);
      const colors = ['red', 'blue', 'green', 'yellow', 'orange', 'purple'];
      const here = coloringOfNet(rects, colors)!;
      const flipped = coloringOfNet(transformNet(rects, 0, true), colors)!;
      expect(sameCubeUpToRotation(flipped, mirrorColoring(here))).toBe(true);
      expect(sameCubeUpToRotation(flipped, here)).toBe(false);
      // turning the net on the page never changes the cube
      expect(sameCubeUpToRotation(coloringOfNet(transformNet(rects, 1, false), colors)!, here)).toBe(true);
    }
  });

  it('opposite faces are the same whichever way the net is drawn', () => {
    for (const cells of CUBE_NETS) {
      const rects = rectsOfCells(cells);
      const faces = foldedFaces(rects)!;
      expect(new Set(faces).size).toBe(6);
      for (const f of faces) expect(faces).toContain(f[0] + (f[1] === '+' ? '-' : '+'));
    }
  });
});

describe('completing a partial net', () => {
  /** Every way to pick `k` of the candidate places, judged independently by folding in 3D. */
  const completions = (partial: NetRect[], k: number): NetRect[][] => {
    const slots = slotCandidates(partial, [1]);
    const out: NetRect[][] = [];
    const walk = (from: number, chosen: NetRect[]) => {
      if (chosen.length === k) {
        const all = [...partial, ...chosen];
        if (!overlappingPair(all) && foldedFaces(all) !== null) out.push(chosen);
        return;
      }
      for (let i = from; i < slots.length; i += 1) walk(i + 1, [...chosen, slots[i].rect]);
    };
    walk(0, []);
    return out;
  };

  it('the validator and the independent 3D fold agree on every choice of places, and the original completion is always among them', () => {
    for (const cells of CUBE_NETS) {
      const full = rectsOfCells(cells);
      for (const k of [1, 2]) {
        for (let a = 0; a < 6; a += 1) {
          const gone = k === 1 ? [a] : [a, (a + 3) % 6];
          const partial = full.filter((_, i) => !gone.includes(i));
          if (!netConnected(partial)) continue;
          const removed = gone.map((i) => full[i]);
          const offered = new Set(slotCandidates(partial, [1]).map((s) => s.id));
          if (!removed.every((r) => offered.has(slotId(r)))) continue;
          const slots = slotCandidates(partial, [1]);
          const good = completions(partial, k);
          expect(good.length).toBeGreaterThanOrEqual(1);
          expect(completionFolds(partial, removed, [1, 1, 1])).toBe(true);
          // every subset the validator accepts is one the 3D fold accepts, and the other way round
          for (let i = 0; i < slots.length; i += 1) {
            if (k === 1) expect(completionFolds(partial, [slots[i].rect], [1, 1, 1])).toBe(good.some((c) => slotId(c[0]) === slots[i].id));
          }
        }
      }
    }
  });

  it('some partial nets have several different completions that all fold, and all of them are accepted', () => {
    let found = 0;
    for (const cells of CUBE_NETS) {
      const full = rectsOfCells(cells);
      for (let a = 0; a < 6; a += 1) {
        const partial = full.filter((_, i) => i !== a);
        if (!netConnected(partial)) continue;
        const good = completions(partial, 1);
        if (good.length >= 2) {
          found += 1;
          for (const c of good) expect(completionFolds(partial, c, [1, 1, 1])).toBe(true);
        }
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('a closed net with five panels is refused, and two panels placed on one spot are refused', () => {
    const full = rectsOfCells(CUBE_NETS[0]);
    const partial = full.slice(0, 4);
    const slots = slotCandidates(partial, [1]);
    expect(completionFolds(partial, [slots[0].rect], [1, 1, 1])).toBe(false);
    expect(completionFolds(partial, [slots[0].rect, slots[0].rect], [1, 1, 1])).toBe(false);
  });

  it('places offered never overlap the net and are against a whole side', () => {
    const partial = rectsOfCells(CUBE_NETS[4]).slice(0, 4);
    for (const slot of slotCandidates(partial, [1])) {
      expect(partial.some((p) => touchSide(p, slot.rect))).toBe(true);
      expect(overlappingPair([...partial, slot.rect])).toBeNull();
    }
  });
});

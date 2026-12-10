/**
 * Nets of boxes, shared by Grade 4 and Grade 7 (G4G-07). Built on the net model of G7A-12 in
 * `src/signedNumbers/solids/solidModel.ts` (rectangles with integer corners, `checkBoxNet` rolling the box over the
 * net, `foldCorners`, `unfoldOver`, the 35 hexominoes) and adding, without changing any of it:
 *
 *  - a diagnosis that says WHY a net fails (count, overlap, disconnected, mismatched panels, inconsistent cycle,
 *    two panels on one face, no box of any size),
 *  - the open (five panel) mode for a box without a lid,
 *  - a deterministic hinge tree and staged fold angles (the data of a fold animation, never the validator),
 *  - the 24 proper rotations of a cube and colourings of its faces: the missing colour, the opposite colour, a
 *    corner view, and the mirror image that no rotation produces,
 *  - candidate positions for the missing panels of a partial net, and the test that a completion folds,
 *  - an enumeration of the grid-aligned nets of a box with exact dimensions.
 *
 * Everything is exact integer arithmetic (a fold of 90 degrees uses exact cosine 0 and sine 1). Nothing here
 * knows about a grade, a language or a drawing style.
 */
import {
  CUBE_NETS,
  IDENTITY,
  PERMS,
  apply,
  checkBoxNet,
  compose,
  faceLabel,
  faceOpposite,
  hinge,
  netSolid,
  rectsOfCells,
  rectsOverlap,
  rollAll,
  touchSide,
  transformCells,
  unfoldOver,
  type Dir,
  type Mat,
  type NetProblem,
  type NetRect,
  type Vec,
} from '../../signedNumbers/solids/solidModel';

const RAD = Math.PI / 180;

// --- diagnosis -----------------------------------------------------------------------------------------------------------

export const overlappingPair = (rects: readonly NetRect[]): [number, number] | null => {
  for (let i = 0; i < rects.length; i += 1) for (let j = i + 1; j < rects.length; j += 1) if (rectsOverlap(rects[i], rects[j])) return [i, j];
  return null;
};

/** Is every panel reachable from the first through panels that share part of a side? */
export function netConnected(rects: readonly NetRect[]): boolean {
  if (rects.length === 0) return false;
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length > 0) {
    const i = queue.shift()!;
    for (let j = 0; j < rects.length; j += 1) if (!seen.has(j) && touchSide(rects[i], rects[j])) { seen.add(j); queue.push(j); }
  }
  return seen.size === rects.length;
}

export type NetFault = NetProblem | 'noBox';
export interface NetDiagnosis {
  ok: boolean;
  fault?: NetFault;
  /** The two overlapping panels (indices), for the fault `overlap`. */
  pair?: [number, number];
  /** When ok: the box it folds into (stated, or found). */
  dims?: Vec;
  /** When ok: the face of the box (`x-`, `z+` ...) each panel becomes. */
  faces?: string[];
}

/**
 * Does this net fold into a closed box? With `dims`, into exactly that box; without, into some box. Panels of the
 * right area are never enough: the box is rolled over the net and every touching pair must land where the roll puts it.
 */
export function diagnoseNet(rects: readonly NetRect[], dims?: Vec): NetDiagnosis {
  const list = [...rects];
  if (list.length !== 6) return { ok: false, fault: 'count' };
  const pair = overlappingPair(list);
  if (pair) return { ok: false, fault: 'overlap', pair };
  if (!netConnected(list)) return { ok: false, fault: 'disconnected' };
  if (dims) {
    const check = checkBoxNet(list, dims);
    return check.ok ? { ok: true, dims, faces: check.faces } : { ok: false, fault: check.problem };
  }
  const solid = netSolid(list);
  if (solid) return { ok: true, dims: solid.dims, faces: checkBoxNet(list, solid.dims).faces };
  return { ok: false, fault: 'noBox' };
}

/** The dimensions of the box a net folds into, sorted ascending; null when it folds into no box. */
export const boxOfNet = (rects: readonly NetRect[]): Vec | null => {
  const d = diagnoseNet(rects);
  return d.ok ? ([...d.dims!].sort((a, b) => a - b) as Vec) : null;
};

export const sameDims = (a: readonly number[], b: readonly number[]): boolean => [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();

// --- the open mode: five panels, a box without a lid ----------------------------------------------------------------------

export const ALL_FACE_LABELS = ['x+', 'x-', 'y+', 'y-', 'z+', 'z-'];

export interface OpenNetCheck {
  ok: boolean;
  problem?: NetProblem | 'notFive';
  faces?: string[];
  /** When ok: the face of the box the net leaves open. */
  open?: string;
}

/** Does a net of five panels fold into the box `dims` with one face missing (an open box, a tank, a tray)? */
export function checkOpenBoxNet(rects: readonly NetRect[], dims: Vec): OpenNetCheck {
  const list = [...rects];
  if (list.length !== 5) return { ok: false, problem: 'notFive' };
  if (overlappingPair(list)) return { ok: false, problem: 'overlap' };
  if (!netConnected(list)) return { ok: false, problem: 'disconnected' };
  let first: NetProblem | undefined;
  for (const perm of PERMS) {
    if (list[0].w !== dims[perm[0]] || list[0].h !== dims[perm[1]]) continue;
    const { problem, states } = rollAll(list, dims, 0, perm);
    const faces = states.map((s) => (s ? faceLabel(s.bottom) : ''));
    const found = problem ?? (states.some((s) => !s) ? 'disconnected' : new Set(faces).size !== 5 ? 'duplicate' : undefined);
    if (!found) return { ok: true, faces, open: ALL_FACE_LABELS.find((label) => !faces.includes(label)) };
    first ??= found;
  }
  return { ok: false, problem: first ?? 'mismatch' };
}

// --- folding: the hinge tree and staged angles ----------------------------------------------------------------------------------

export interface HingeTree {
  /** The panel each panel is hinged to (null for the root, panel 0). */
  parent: (number | null)[];
  /** Which side of the parent the panel hangs from. */
  side: (Dir | null)[];
  depth: number[];
  /** Breadth-first order, parents before children. */
  order: number[];
  maxDepth: number;
}

/** The deterministic hinge tree: breadth-first from panel 0, neighbours taken in index order. A connected net reaches every panel. */
export function hingeTree(rects: readonly NetRect[]): HingeTree {
  const n = rects.length;
  const parent: (number | null)[] = Array(n).fill(null);
  const side: (Dir | null)[] = Array(n).fill(null);
  const depth: number[] = Array(n).fill(-1);
  const order = [0];
  depth[0] = 0;
  for (let q = 0; q < order.length; q += 1) {
    const i = order[q];
    for (let j = 0; j < n; j += 1) {
      if (depth[j] >= 0) continue;
      const dir = touchSide(rects[i], rects[j]);
      if (!dir) continue;
      parent[j] = i;
      side[j] = dir;
      depth[j] = depth[i] + 1;
      order.push(j);
    }
  }
  return { parent, side, depth, order, maxDepth: Math.max(...depth) };
}

/**
 * Angle (degrees) of every hinge when the fold has progressed to `progress` (0 flat, `maxDepth` folded shut): the outer
 * panels fold last. The angles are negative: the net lies in the plane z = 0 seen from above and folds AWAY from the
 * viewer, as paper does when its printed side ends on the outside of the box.
 */
export function foldAngles(tree: HingeTree, progress: number): number[] {
  return tree.depth.map((d) => {
    const done = d <= 0 ? 0 : Math.min(1, Math.max(0, progress - (d - 1)));
    return done === 0 ? 0 : -90 * done;
  });
}

/** The corners of every panel with each hinge folded by its own angle; 0 and plus or minus 90 degrees are exact. */
export function foldedCorners(rects: readonly NetRect[], tree: HingeTree, angles: readonly number[]): Vec[][] {
  const maps: (Mat | undefined)[] = Array(rects.length).fill(undefined);
  maps[0] = IDENTITY;
  for (const i of tree.order) {
    const p = tree.parent[i];
    if (p === null) continue;
    const a = angles[i];
    const right = Math.abs(a) === 90;
    const c = right ? 0 : a === 0 ? 1 : Math.cos(a * RAD);
    const s = right ? Math.sign(a) : a === 0 ? 0 : Math.sin(a * RAD);
    maps[i] = compose(maps[p]!, hinge(rects[p], tree.side[i]!, c, s));
  }
  return rects.map((r, i) => ([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]] as [number, number][]).map(([x, y]) => apply(maps[i] ?? IDENTITY, [x, y, 0])));
}

/**
 * Folds the net shut in 3D (integer coordinates) and names the face of the bounding box each panel becomes (`x+`, `z-` ...,
 * by the side of the box it lies on). Null when some panel is not exactly one face of the box or two panels fall on the same
 * face. This is a check independent of the rolling one in `diagnoseNet`, and the source of the colours of a folded cube.
 */
export function foldedFaces(rects: readonly NetRect[]): string[] | null {
  if (rects.length !== 6 || !netConnected(rects)) return null;
  const tree = hingeTree(rects);
  const corners = foldedCorners(rects, tree, foldAngles(tree, tree.maxDepth));
  const all = corners.flat();
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k])));
  const labels: string[] = [];
  for (const face of corners) {
    const flat = [0, 1, 2].find((k) => lo[k] < hi[k] && face.every((p) => p[k] === face[0][k]) && (face[0][k] === lo[k] || face[0][k] === hi[k]));
    if (flat === undefined) return null;
    const spans = [0, 1, 2].filter((k) => k !== flat);
    for (const k of spans) {
      if (Math.min(...face.map((p) => p[k])) !== lo[k] || Math.max(...face.map((p) => p[k])) !== hi[k]) return null;
    }
    labels.push(`${'xyz'[flat]}${face[0][flat] === hi[flat] ? '+' : '-'}`);
  }
  return new Set(labels).size === 6 ? labels : null;
}

// --- the 24 rotations of a cube and coloured nets -------------------------------------------------------------------------------

export type Rotation = Vec[];
const det3 = (m: Rotation): number =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

/** The 24 proper rotations of a cube: signed permutation matrices of determinant +1 (a mirror image has determinant -1). */
export const CUBE_ROTATIONS: Rotation[] = (() => {
  const out: Rotation[] = [];
  for (const perm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    for (let signs = 0; signs < 8; signs += 1) {
      const m: Rotation = [0, 1, 2].map((row) => {
        const r: Vec = [0, 0, 0];
        r[perm[row]] = signs & (1 << row) ? -1 : 1;
        return r;
      });
      if (det3(m) === 1) out.push(m);
    }
  }
  return out;
})();

const vecOfLabel = (label: string): Vec => {
  const v: Vec = [0, 0, 0];
  v['xyz'.indexOf(label[0])] = label[1] === '+' ? 1 : -1;
  return v;
};
const labelOfVec = (v: Vec): string => {
  const k = v.findIndex((n) => n !== 0);
  return `${'xyz'[k]}${v[k] > 0 ? '+' : '-'}`;
};
const turn = (m: Rotation, v: Vec): Vec => [0, 1, 2].map((r) => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2]) as Vec;

/** The colour of each face of a cube, by face label (`x+` ... `z-`). */
export type Coloring = Record<string, string>;

/**
 * The colours of the faces of the cube a coloured net folds into, seen from OUTSIDE the cube (the printed side of the
 * paper ends outside): `colors[i]` is the colour of panel i. Null when the net does not fold into a cube. It comes from
 * really folding the net in 3D, so a mirror image of a net gives the mirror image of the cube.
 */
export function coloringOfNet(rects: readonly NetRect[], colors: readonly string[]): Coloring | null {
  const faces = foldedFaces(rects);
  if (!faces || !rects.every((r) => r.w === rects[0].w && r.h === rects[0].w)) return null;
  const out: Coloring = {};
  faces.forEach((face, i) => { out[face] = colors[i]; });
  return out;
}

export const rotateColoring = (coloring: Coloring, rotation: Rotation): Coloring => {
  const out: Coloring = {};
  for (const face of ALL_FACE_LABELS) out[labelOfVec(turn(rotation, vecOfLabel(face)))] = coloring[face];
  return out;
};

/** The mirror image of a cube (x reversed): never a rotation, so a colouring with six different colours is never turned into it. */
export const mirrorColoring = (coloring: Coloring): Coloring => {
  const out: Coloring = {};
  for (const face of ALL_FACE_LABELS) out[face[0] === 'x' ? faceOpposite(face) : face] = coloring[face];
  return out;
};

export const sameColoring = (a: Coloring, b: Coloring): boolean => ALL_FACE_LABELS.every((face) => a[face] === b[face]);
export const sameCubeUpToRotation = (a: Coloring, b: Coloring): boolean => CUBE_ROTATIONS.some((r) => sameColoring(rotateColoring(a, r), b));

/** The colour on the face opposite the face of this colour. */
export const oppositeColor = (coloring: Coloring, color: string): string => {
  const face = ALL_FACE_LABELS.find((f) => coloring[f] === color);
  if (!face) throw new Error(`no face coloured ${color}`);
  return coloring[faceOpposite(face)];
};

/** What is seen when the cube stands in the default view: the top, the front and the right face. */
export interface Corner {
  top: string;
  front: string;
  right: string;
}
export const cornerOf = (coloring: Coloring): Corner => ({ top: coloring['z+'], front: coloring['y-'], right: coloring['x+'] });
const sameCorner = (a: Corner, b: Corner): boolean => a.top === b.top && a.front === b.front && a.right === b.right;

/** Every corner view the cube can show when it is turned in any of the 24 ways. */
export const cornersOfCube = (coloring: Coloring): Corner[] => CUBE_ROTATIONS.map((r) => cornerOf(rotateColoring(coloring, r)));
export const showsCorner = (coloring: Coloring, corner: Corner): boolean => cornersOfCube(coloring).some((c) => sameCorner(c, corner));

/**
 * Colours that can be on the right when the cube shows `top` and `front` (any way of turning the cube that does so is
 * allowed). With six different colours exactly one colour fits: the other adjacent colour is the mirror image.
 */
export const rightColorsFor = (coloring: Coloring, top: string, front: string): string[] =>
  [...new Set(cornersOfCube(coloring).filter((c) => c.top === top && c.front === front).map((c) => c.right))];

// --- completing a partial net ----------------------------------------------------------------------------------------------------

export interface NetSlot {
  id: string;
  rect: NetRect;
}
export const slotId = (r: NetRect): string => `${r.x}.${r.y}.${r.w}.${r.h}`;

/**
 * Where a panel could be hinged to the net so far: against a whole side of a panel, as deep as one of `depths` (the
 * dimensions of the box), without overlapping anything. These are the places a student can tap.
 */
export function slotCandidates(partial: readonly NetRect[], depths: readonly number[]): NetSlot[] {
  const out = new Map<string, NetSlot>();
  for (const r of partial) {
    for (const d of new Set(depths)) {
      const options: NetRect[] = [
        { x: r.x + r.w, y: r.y, w: d, h: r.h },
        { x: r.x - d, y: r.y, w: d, h: r.h },
        { x: r.x, y: r.y + r.h, w: r.w, h: d },
        { x: r.x, y: r.y - d, w: r.w, h: d },
      ];
      for (const rect of options) {
        if (partial.some((p) => rectsOverlap(p, rect))) continue;
        out.set(slotId(rect), { id: slotId(rect), rect });
      }
    }
  }
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** Does `partial` plus the chosen slots fold into the box (6 panels) or the open box (5 panels, `open`)? Never judged by area alone. */
export function completionFolds(partial: readonly NetRect[], chosen: readonly NetRect[], dims: Vec, open = false): boolean {
  const all = [...partial, ...chosen];
  return open ? checkOpenBoxNet(all, dims).ok : diagnoseNet(all, dims).ok;
}

// --- generating nets ----------------------------------------------------------------------------------------------------------------

const netKey = (rects: readonly NetRect[]): string => rects.map((r) => `${r.x},${r.y},${r.w},${r.h}`).sort().join(';');
export const normalizeNet = (rects: readonly NetRect[]): NetRect[] => {
  const mx = Math.min(...rects.map((r) => r.x));
  const my = Math.min(...rects.map((r) => r.y));
  return rects.map((r) => ({ ...r, x: r.x - mx, y: r.y - my }));
};

const cache = new Map<string, NetRect[][]>();

/**
 * The grid-aligned nets of the box `dims`: the box is unfolded over each of the 11 cube-net patterns, each of its 8
 * turns and flips, from each square, standing on each of its faces; the result is kept only when `diagnoseNet`
 * (an independent check, not the construction) says it folds into exactly this box. Nets that are the same
 * picture are listed once. Not every net of a box is here (panels may also be staggered), but every net here is a net.
 */
export function boxNets(dims: Vec): NetRect[][] {
  const key = dims.join('x');
  const have = cache.get(key);
  if (have) return have;
  const seen = new Map<string, NetRect[]>();
  for (const pattern of CUBE_NETS) {
    for (let symmetry = 0; symmetry < 8; symmetry += 1) {
      const cells = transformCells(pattern, symmetry);
      for (let root = 0; root < 6; root += 1) {
        for (const perm of PERMS) {
          const rects = unfoldOver(cells, dims, root, perm);
          if (!rects) continue;
          const k = netKey(rects);
          if (seen.has(k)) continue;
          if (diagnoseNet(rects, dims).ok) seen.set(k, rects);
        }
      }
    }
  }
  const list = [...seen.values()];
  cache.set(key, list);
  return list;
}

/** Turns a net a quarter turn `quarters` times and optionally flips it: the same net as a picture on the grid. */
export function transformNet(rects: readonly NetRect[], quarters: number, flip: boolean): NetRect[] {
  let out = rects.map((r) => ({ ...r }));
  for (let i = 0; i < quarters % 4; i += 1) out = out.map((r) => ({ x: -(r.y + r.h), y: r.x, w: r.h, h: r.w }));
  if (flip) out = out.map((r) => ({ ...r, x: -(r.x + r.w) }));
  return normalizeNet(out);
}

/** Rectangles of a hexomino pattern (unit squares), for the cube. */
export const squaresOf = (cells: [number, number][]): NetRect[] => rectsOfCells(cells);

/** Total area of the panels: for a net that folds into a box, its surface area. */
export const netArea = (rects: readonly NetRect[]): number => rects.reduce((sum, r) => sum + r.w * r.h, 0);

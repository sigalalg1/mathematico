/**
 * G7A-12: the model for cuboids and cubes.
 *
 * Everything is computed from coordinates. A box is eight vertices; its faces
 * and edges come from them; the picture is an orthographic projection of those
 * vertices (a small yaw/pitch camera), and a face, edge or vertex is hidden
 * exactly when no face that touches it faces the camera. A net is a list of
 * rectangles in the plane; whether it folds into the stated box is decided by
 * rolling the box over the net (`checkBoxNet`) and cross-checked by really
 * folding the rectangles in 3D (`foldNet3D`). The drawing is never trusted for
 * a measurement: labels carry the numbers and `solidFigureProblems` measures
 * the model back against them.
 */
import { add, mul, rat, type Rational } from '../rational';

export type Vec = [number, number, number];
const RAD = Math.PI / 180;

// --- camera -------------------------------------------------------------------------------------------------------------------

export interface View {
  /** Degrees around the vertical axis; 0 looks at the front face (y = 0). */
  yaw: number;
  /** Degrees above the horizon; negative looks from below. */
  pitch: number;
}

/** Four turns of 90 degrees, none of which shows a face edge-on. */
export const YAWS = [30, 120, 210, 300];
export const PITCHES = [25, -25];
export const DEFAULT_VIEW: View = { yaw: 30, pitch: 25 };

/** The unit vector from the object towards the camera. */
export function towardViewer({ yaw, pitch }: View): Vec {
  const p = pitch * RAD;
  const y = yaw * RAD;
  return [Math.cos(p) * Math.sin(y), -Math.cos(p) * Math.cos(y), Math.sin(p)];
}

const rightOf = ({ yaw }: View): Vec => [Math.cos(yaw * RAD), Math.sin(yaw * RAD), 0];
const upOf = ({ yaw, pitch }: View): Vec => [-Math.sin(pitch * RAD) * Math.sin(yaw * RAD), Math.sin(pitch * RAD) * Math.cos(yaw * RAD), Math.cos(pitch * RAD)];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Screen position (y up) of a point. */
export function project(p: Vec, view: View): [number, number] {
  return [dot(p, rightOf(view)), dot(p, upOf(view))];
}

/** Larger means nearer the camera. */
export const depthOf = (p: Vec, view: View): number => dot(p, towardViewer(view));

// --- the box ------------------------------------------------------------------------------------------------------------------

/** Vertex names of the textbook cuboid ABCDEFGH, by vertex index (bit 0 = x, bit 1 = y, bit 2 = z). */
export const VERTEX_NAMES = ['A', 'B', 'D', 'C', 'E', 'F', 'H', 'G'];
/** Face names by index axis * 2 + side: left, right, front, back, bottom, top. */
export const FACE_NAMES = ['ADHE', 'BCGF', 'ABFE', 'DCGH', 'ABCD', 'EFGH'];
export const FACE_WORDS = ['left', 'right', 'front', 'back', 'bottom', 'top'] as const;
export const AXIS_WORDS = ['length', 'width', 'height'] as const;

export interface Face {
  index: number;
  axis: 0 | 1 | 2;
  side: 0 | 1;
  verts: [number, number, number, number];
  normal: Vec;
  name: string;
}
export interface Edge {
  from: number;
  to: number;
  axis: 0 | 1 | 2;
  /** The two faces that meet along the edge. */
  faces: [number, number];
  name: string;
}

export const boxVertices = (dims: Vec): Vec[] => Array.from({ length: 8 }, (_, i) => [(i & 1) * dims[0], ((i >> 1) & 1) * dims[1], ((i >> 2) & 1) * dims[2]] as Vec);

export const FACES: Face[] = (() => {
  const out: Face[] = [];
  for (const axis of [0, 1, 2] as const) {
    for (const side of [0, 1] as const) {
      const i = (axis + 1) % 3;
      const j = (axis + 2) % 3;
      const at = (a: number, b: number) => (side << axis) | (a << i) | (b << j);
      const normal: Vec = [0, 0, 0];
      normal[axis] = side === 1 ? 1 : -1;
      out.push({ index: axis * 2 + side, axis, side, verts: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], normal, name: FACE_NAMES[axis * 2 + side] });
    }
  }
  return out;
})();

export const EDGES: Edge[] = (() => {
  const out: Edge[] = [];
  for (const axis of [0, 1, 2] as const) {
    const i = (axis + 1) % 3;
    const j = (axis + 2) % 3;
    for (const a of [0, 1]) {
      for (const b of [0, 1]) {
        const from = (a << i) | (b << j);
        const to = from | (1 << axis);
        const name = [VERTEX_NAMES[from], VERTEX_NAMES[to]].sort().join('');
        out.push({ from, to, axis, faces: [i * 2 + a, j * 2 + b], name });
      }
    }
  }
  return out;
})();

export const edgeByName = (name: string): Edge => {
  const edge = EDGES.find((candidate) => candidate.name === name || candidate.name === [...name].reverse().join(''));
  if (!edge) throw new Error(`no edge ${name}`);
  return edge;
};

export const faceVisible = (face: Face, view: View): boolean => dot(face.normal, towardViewer(view)) > 1e-9;
export const edgeVisible = (edge: Edge, view: View): boolean => edge.faces.some((index) => faceVisible(FACES[index], view));
export const vertexVisible = (vertex: number, view: View): boolean => FACES.some((face) => face.verts.includes(vertex) && faceVisible(face, view));

/** Every face is seen at an angle: none edge-on (which would make hidden and visible ambiguous). */
export const viewIsClear = (view: View): boolean => FACES.every((face) => Math.abs(dot(face.normal, towardViewer(view))) > 0.05);

/** The four edges parallel to an edge (itself included). */
export const parallelEdges = (edge: Edge): Edge[] => EDGES.filter((candidate) => candidate.axis === edge.axis);

// --- exact measures -----------------------------------------------------------------------------------------------------------

export const volumeOf = (a: Rational, b: Rational, c: Rational): Rational => mul(mul(a, b), c);
export const faceAreasOf = (a: Rational, b: Rational, c: Rational): [Rational, Rational, Rational] => [mul(b, c), mul(a, c), mul(a, b)];
export const surfaceOf = (a: Rational, b: Rational, c: Rational): Rational => {
  const [x, y, z] = faceAreasOf(a, b, c);
  return mul(rat(2), add(add(x, y), z));
};
export const edgeTotalOf = (a: Rational, b: Rational, c: Rational): Rational => mul(rat(4), add(add(a, b), c));

// --- unit cubes ---------------------------------------------------------------------------------------------------------------

export type Voxel = [number, number, number];

export const voxelKey = (v: Voxel): string => v.join(',');

/** Cubes of a stack from a plan of heights: `plan[row][col]`, row 0 at the front (y = 0), column 0 at the left (x = 0). */
export function voxelsFromPlan(plan: number[][]): Voxel[] {
  const out: Voxel[] = [];
  plan.forEach((row, y) => row.forEach((height, x) => { for (let z = 0; z < height; z += 1) out.push([x, y, z]); }));
  return out;
}

export function voxelsOfBox(dims: Vec): Voxel[] {
  const out: Voxel[] = [];
  for (let x = 0; x < dims[0]; x += 1) for (let y = 0; y < dims[1]; y += 1) for (let z = 0; z < dims[2]; z += 1) out.push([x, y, z]);
  return out;
}

const NEIGHBOURS: Voxel[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Faces of unit cubes with no other cube against them: the surface of the solid, counted face by face. */
export function exposedFaces(voxels: Voxel[]): number {
  const set = new Set(voxels.map(voxelKey));
  let count = 0;
  for (const [x, y, z] of voxels) for (const [dx, dy, dz] of NEIGHBOURS) if (!set.has(voxelKey([x + dx, y + dy, z + dz]))) count += 1;
  return count;
}

/** How many faces of one unit cube of a solid lie on its outside (these are the painted ones when the solid is painted). */
export function outsideFacesOf(voxels: Voxel[], v: Voxel): number {
  const set = new Set(voxels.map(voxelKey));
  return NEIGHBOURS.filter(([dx, dy, dz]) => !set.has(voxelKey([v[0] + dx, v[1] + dy, v[2] + dz]))).length;
}

/** Back to front for painting: along each axis the cubes nearer the camera come later. */
export function paintOrder(voxels: Voxel[], view: View): Voxel[] {
  const u = towardViewer(view);
  const key = (v: Voxel) => Math.sign(u[0]) * v[0] + Math.sign(u[1]) * v[1] + Math.sign(u[2]) * v[2];
  return [...voxels].sort((a, b) => key(a) - key(b) || a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

/** A face of a unit cube (axis and side) is seen when the camera faces it and no cube stands in the line of sight. */
export function voxelFaceSeen(set: Set<string>, v: Voxel, axis: 0 | 1 | 2, side: 0 | 1, view: View): boolean {
  const u = towardViewer(view);
  if ((side === 1 ? 1 : -1) * u[axis] <= 1e-9) return false;
  const start: Vec = [v[0] + 0.5, v[1] + 0.5, v[2] + 0.5];
  start[axis] += side === 1 ? 0.5 : -0.5;
  for (let t = 0.01; t < 40; t += 0.01) {
    const p: Vec = [start[0] + u[0] * t, start[1] + u[1] * t, start[2] + u[2] * t];
    if (set.has(voxelKey([Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])]))) return false;
  }
  return true;
}

export function visibleVoxels(voxels: Voxel[], view: View): Voxel[] {
  const set = new Set(voxels.map(voxelKey));
  return voxels.filter((v) => ([0, 1, 2] as const).some((axis) => ([0, 1] as const).some((side) => voxelFaceSeen(set, v, axis, side, view))));
}

// --- nets ---------------------------------------------------------------------------------------------------------------------

/** A face of a net: a rectangle in the plane with integer corners (y up). */
export interface NetRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FaceRef {
  axis: 0 | 1 | 2;
  sign: 1 | -1;
}
export const faceLabel = (f: FaceRef): string => `${'xyz'[f.axis]}${f.sign > 0 ? '+' : '-'}`;

export interface Roll {
  bottom: FaceRef;
  top: FaceRef;
  north: FaceRef;
  south: FaceRef;
  east: FaceRef;
  west: FaceRef;
}
export type Dir = 'E' | 'W' | 'N' | 'S';
const sameFace = (a: FaceRef, b: FaceRef) => a.axis === b.axis && a.sign === b.sign;
const sameRoll = (a: Roll, b: Roll) => (Object.keys(a) as (keyof Roll)[]).every((k) => sameFace(a[k], b[k]));

function rolled(s: Roll, dir: Dir): Roll {
  switch (dir) {
    case 'E':
      return { ...s, bottom: s.east, east: s.top, top: s.west, west: s.bottom };
    case 'W':
      return { ...s, bottom: s.west, west: s.top, top: s.east, east: s.bottom };
    case 'N':
      return { ...s, bottom: s.north, north: s.top, top: s.south, south: s.bottom };
    case 'S':
      return { ...s, bottom: s.south, south: s.top, top: s.north, north: s.bottom };
  }
}

/** Where the box lands after rolling over the side `dir` of `r`: its new footprint. */
function landing(r: NetRect, s: Roll, dir: Dir, dims: Vec): NetRect {
  const height = dims[s.top.axis];
  switch (dir) {
    case 'E':
      return { x: r.x + r.w, y: r.y, w: height, h: r.h };
    case 'W':
      return { x: r.x - height, y: r.y, w: height, h: r.h };
    case 'N':
      return { x: r.x, y: r.y + r.h, w: r.w, h: height };
    case 'S':
      return { x: r.x, y: r.y - height, w: r.w, h: height };
  }
}

const overlap = (a0: number, a1: number, b0: number, b1: number): number => Math.min(a1, b1) - Math.max(a0, b0);

/** Which side of `a` does `b` touch along a segment of positive length? */
export function touchSide(a: NetRect, b: NetRect): Dir | null {
  if (a.x + a.w === b.x && overlap(a.y, a.y + a.h, b.y, b.y + b.h) > 0) return 'E';
  if (b.x + b.w === a.x && overlap(a.y, a.y + a.h, b.y, b.y + b.h) > 0) return 'W';
  if (a.y + a.h === b.y && overlap(a.x, a.x + a.w, b.x, b.x + b.w) > 0) return 'N';
  if (b.y + b.h === a.y && overlap(a.x, a.x + a.w, b.x, b.x + b.w) > 0) return 'S';
  return null;
}

export const rectsOverlap = (a: NetRect, b: NetRect): boolean => overlap(a.x, a.x + a.w, b.x, b.x + b.w) > 0 && overlap(a.y, a.y + a.h, b.y, b.y + b.h) > 0;
/** Does any pair of rectangles overlap? */
export const overlapRects = (rects: NetRect[]): boolean => rects.some((r, i) => rects.some((s, j) => i < j && rectsOverlap(r, s)));
const sameRect = (a: NetRect, b: NetRect) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export type NetProblem = 'count' | 'overlap' | 'mismatch' | 'conflict' | 'disconnected' | 'duplicate';
export interface NetCheck {
  ok: boolean;
  problem?: NetProblem;
  /** When ok: the face of the box each rectangle becomes (`x-`, `z+` ...). */
  faces?: string[];
}

const PERMUTATIONS: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

export function startRoll([ax, ay, az]: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2]): Roll {
  return {
    bottom: { axis: az, sign: -1 },
    top: { axis: az, sign: 1 },
    east: { axis: ax, sign: 1 },
    west: { axis: ax, sign: -1 },
    north: { axis: ay, sign: 1 },
    south: { axis: ay, sign: -1 },
  };
}

/** Rolls a box with these dimensions over the net starting at rectangle `root`. */
export function rollAll(rects: NetRect[], dims: Vec, root: number, perm: (typeof PERMUTATIONS)[number]): { problem?: NetProblem; states: (Roll | undefined)[] } {
  const states: (Roll | undefined)[] = Array(rects.length).fill(undefined);
  states[root] = startRoll(perm);
  const queue = [root];
  while (queue.length > 0) {
    const i = queue.shift()!;
    const state = states[i]!;
    for (let j = 0; j < rects.length; j += 1) {
      if (j === i) continue;
      const dir = touchSide(rects[i], rects[j]);
      if (!dir) continue;
      const next = rolled(state, dir);
      if (!sameRect(landing(rects[i], state, dir, dims), rects[j])) return { problem: 'mismatch', states };
      const known = states[j];
      if (known) {
        if (!sameRoll(known, next)) return { problem: 'conflict', states };
      } else {
        states[j] = next;
        queue.push(j);
      }
    }
  }
  return { states };
}

/**
 * Does this net fold into the cuboid `dims` (every face used once)? The box is
 * rolled over the net: each neighbouring rectangle must be exactly where the
 * rolled face lands, and the six faces that touch down must all differ.
 */
export function checkBoxNet(rects: NetRect[], dims: Vec): NetCheck {
  if (rects.length !== 6) return { ok: false, problem: 'count' };
  for (let i = 0; i < rects.length; i += 1) for (let j = i + 1; j < rects.length; j += 1) if (rectsOverlap(rects[i], rects[j])) return { ok: false, problem: 'overlap' };
  let first: NetProblem | undefined;
  for (const perm of PERMUTATIONS) {
    const [ax, ay] = perm;
    if (rects[0].w !== dims[ax] || rects[0].h !== dims[ay]) continue;
    const { problem, states } = rollAll(rects, dims, 0, perm);
    const found = problem ?? (states.some((s) => !s) ? 'disconnected' : new Set(states.map((s) => faceLabel(s!.bottom))).size !== 6 ? 'duplicate' : undefined);
    if (!found) return { ok: true, faces: states.map((s) => faceLabel(s!.bottom)) };
    first ??= found;
  }
  return { ok: false, problem: first ?? 'mismatch' };
}

/** The box a net folds into, whatever its size: found by trying every third dimension that occurs in the net. */
export function netSolid(rects: NetRect[]): { kind: 'cube' | 'cuboid'; dims: Vec } | null {
  if (rects.length !== 6) return null;
  for (const z of new Set(rects.flatMap((r) => [r.w, r.h]))) {
    const dims: Vec = [rects[0].w, rects[0].h, z];
    if (checkBoxNet(rects, dims).ok) return { kind: dims[0] === dims[1] && dims[1] === dims[2] ? 'cube' : 'cuboid', dims };
  }
  return null;
}

export const faceOpposite =(label: string): string => `${label[0]}${label[1] === '+' ? '-' : '+'}`;

// --- folding a net in 3D (the independent check, and the picture of folding) ---------------------------------------------

export type Mat = { r: Vec[]; t: Vec };
export const IDENTITY: Mat = { r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] };
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const applyR = (r: Vec[], v: Vec): Vec => [r[0][0] * v[0] + r[1][0] * v[1] + r[2][0] * v[2], r[0][1] * v[0] + r[1][1] * v[1] + r[2][1] * v[2], r[0][2] * v[0] + r[1][2] * v[1] + r[2][2] * v[2]];
export const apply = (m: Mat, p: Vec): Vec => {
  const v = applyR(m.r, p);
  return [v[0] + m.t[0], v[1] + m.t[1], v[2] + m.t[2]];
};
export const compose = (outer: Mat, inner: Mat): Mat => {
  const columns = inner.r.map((column) => applyR(outer.r, column));
  const shift = apply(outer, inner.t);
  return { r: columns, t: shift };
};

/** The map from a neighbour's plane into its parent's frame when folded up by an angle with this cosine and sine. */
export function hinge(parent: NetRect, dir: Dir, c: number, s: number): Mat {
  const x0 = parent.x;
  const x1 = parent.x + parent.w;
  const y0 = parent.y;
  const y1 = parent.y + parent.h;
  const frame = (ex: Vec, ey: Vec, t: Vec): Mat => ({ r: [ex, ey, cross(ex, ey)], t });
  switch (dir) {
    case 'E':
      return frame([c, 0, s], [0, 1, 0], [x1 - x1 * c, 0, -x1 * s]);
    case 'W':
      return frame([c, 0, -s], [0, 1, 0], [x0 - x0 * c, 0, x0 * s]);
    case 'N':
      return frame([1, 0, 0], [0, c, s], [0, y1 - y1 * c, -y1 * s]);
    case 'S':
      return frame([1, 0, 0], [0, c, -s], [0, y0 - y0 * c, y0 * s]);
  }
}

/** The four corners of every rectangle when each crease is folded by `degrees` (90 = folded shut, exactly). */
export function foldCorners(rects: NetRect[], degrees: number): Vec[][] {
  const c = degrees === 90 ? 0 : Math.cos(degrees * RAD);
  const s = degrees === 90 ? 1 : Math.sin(degrees * RAD);
  const maps: (Mat | undefined)[] = Array(rects.length).fill(undefined);
  maps[0] = IDENTITY;
  const queue = [0];
  while (queue.length > 0) {
    const i = queue.shift()!;
    for (let j = 0; j < rects.length; j += 1) {
      if (maps[j] || j === i) continue;
      const dir = touchSide(rects[i], rects[j]);
      if (!dir) continue;
      maps[j] = compose(maps[i]!, hinge(rects[i], dir, c, s));
      queue.push(j);
    }
  }
  return rects.map((r, i) => {
    const m = maps[i] ?? IDENTITY;
    return ([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]] as [number, number][]).map(([x, y]) => apply(m, [x, y, 0]));
  });
}

export interface Fold3D {
  ok: boolean;
  /** The folded box, when ok: its sorted dimensions. */
  dims?: number[];
}

const same = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** Really folds the net shut (integer 3D coordinates) and checks it is the surface of a cuboid, each face once. */
export function foldNet3D(rects: NetRect[]): Fold3D {
  if (rects.length !== 6) return { ok: false };
  for (let i = 0; i < 6; i += 1) for (let j = i + 1; j < 6; j += 1) if (rectsOverlap(rects[i], rects[j])) return { ok: false };
  const corners = foldCorners(rects, 90);
  const connected = (() => {
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length > 0) {
      const i = queue.shift()!;
      for (let j = 0; j < 6; j += 1) if (!seen.has(j) && touchSide(rects[i], rects[j])) { seen.add(j); queue.push(j); }
    }
    return seen.size === 6;
  })();
  if (!connected) return { ok: false };
  const all = corners.flat();
  const lo: Vec = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k]))) as Vec;
  const hi: Vec = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k]))) as Vec;
  const dims = [0, 1, 2].map((k) => hi[k] - lo[k]);
  if (dims.some((d) => d <= 0)) return { ok: false };
  // Each rectangle must be exactly one face of the bounding box, and all six faces must be covered.
  const covered = new Set<string>();
  for (const face of corners) {
    const flat = [0, 1, 2].find((k) => face.every((p) => p[k] === face[0][k]) && (face[0][k] === lo[k] || face[0][k] === hi[k]));
    if (flat === undefined) return { ok: false };
    const others = [0, 1, 2].filter((k) => k !== flat);
    const expected: Vec[] = [];
    for (const a of [lo[others[0]], hi[others[0]]]) for (const b of [lo[others[1]], hi[others[1]]]) {
      const p: Vec = [0, 0, 0];
      p[flat] = face[0][flat];
      p[others[0]] = a;
      p[others[1]] = b;
      expected.push(p);
    }
    if (!expected.every((e) => face.some((p) => same(p, e)))) return { ok: false };
    covered.add(`${flat}:${face[0][flat] === lo[flat] ? 0 : 1}`);
  }
  if (covered.size !== 6) return { ok: false };
  // Neighbouring rectangles must share their creases after folding.
  for (let i = 0; i < 6; i += 1) {
    for (let j = i + 1; j < 6; j += 1) {
      if (!touchSide(rects[i], rects[j])) continue;
      const shared = corners[i].filter((p) => corners[j].some((q) => same(p, q)));
      if (shared.length < 2) return { ok: false };
    }
  }
  return { ok: true, dims: [...dims].sort((a, b) => a - b) };
}

export interface GluePair {
  a: { rect: number; side: Dir };
  b: { rect: number; side: Dir };
}

/** Which sides of a folded net meet (are glued): boundary sides with the same 3D segment. */
export function gluePairs(rects: NetRect[]): GluePair[] {
  const corners = foldCorners(rects, 90);
  const sides: { rect: number; side: Dir; key: string }[] = [];
  const order: [Dir, number, number][] = [['S', 0, 1], ['E', 1, 2], ['N', 3, 2], ['W', 0, 3]];
  rects.forEach((rect, i) => {
    for (const [side, p, q] of order) {
      if (rects.some((other, j) => j !== i && touchSide(rect, other) === side)) continue;
      const ends = [corners[i][p], corners[i][q]].map((v) => v.join(',')).sort();
      sides.push({ rect: i, side, key: ends.join('|') });
    }
  });
  const pairs: GluePair[] = [];
  for (let i = 0; i < sides.length; i += 1) for (let j = i + 1; j < sides.length; j += 1) if (sides[i].key === sides[j].key) pairs.push({ a: sides[i], b: sides[j] });
  return pairs;
}

export const sideLength = (r: NetRect, side: Dir): number => (side === 'E' || side === 'W' ? r.h : r.w);

// --- building nets ------------------------------------------------------------------------------------------------------------

export type Cell = [number, number];
const cellKey = (c: Cell) => `${c[0]},${c[1]}`;

const normalizeCells = (cells: Cell[]): Cell[] => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const SYMMETRIES: ((c: Cell) => Cell)[] = [
  ([x, y]) => [x, y],
  ([x, y]) => [-y, x],
  ([x, y]) => [-x, -y],
  ([x, y]) => [y, -x],
  ([x, y]) => [-x, y],
  ([x, y]) => [y, x],
  ([x, y]) => [x, -y],
  ([x, y]) => [-y, -x],
];
const canonicalKey = (cells: Cell[]): string => SYMMETRIES.map((f) => normalizeCells(cells.map(f)).map(cellKey).join(';')).sort()[0];

/** Every hexomino (six squares joined edge to edge) up to turning and flipping: 35 of them. */
export const HEXOMINOES: Cell[][] = (() => {
  let level: Cell[][] = [[[0, 0]]];
  for (let size = 1; size < 6; size += 1) {
    const seen = new Map<string, Cell[]>();
    for (const shape of level) {
      const have = new Set(shape.map(cellKey));
      for (const [x, y] of shape) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next: Cell = [x + dx, y + dy];
          if (have.has(cellKey(next))) continue;
          const grown = normalizeCells([...shape, next]);
          const key = canonicalKey(grown);
          if (!seen.has(key)) seen.set(key, grown);
        }
      }
    }
    level = [...seen.values()];
  }
  return level.sort((a, b) => canonicalKey(a).localeCompare(canonicalKey(b)));
})();

/** The squares of a hexomino as net rectangles (y up). */
export const rectsOfCells = (cells: Cell[]): NetRect[] => {
  const top = Math.max(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => ({ x, y: top - y, w: 1, h: 1 }));
};

export const isCubeNetCells = (cells: Cell[]): boolean => checkBoxNet(rectsOfCells(cells), [1, 1, 1]).ok;

export const CUBE_NETS: Cell[][] = HEXOMINOES.filter(isCubeNetCells);
export const NOT_CUBE_NETS: Cell[][] = HEXOMINOES.filter((cells) => !isCubeNetCells(cells));

/** Does the hexomino contain a 2 by 2 block (four squares meeting at a point)? */
export const hasBlock = (cells: Cell[]): boolean => {
  const have = new Set(cells.map(cellKey));
  return cells.some(([x, y]) => have.has(cellKey([x + 1, y])) && have.has(cellKey([x, y + 1])) && have.has(cellKey([x + 1, y + 1])));
};

/** The six turned and flipped copies of a hexomino pattern, for variety. */
export const transformCells = (cells: Cell[], symmetry: number): Cell[] => normalizeCells(cells.map(SYMMETRIES[symmetry % 8]));

/**
 * Unfolds a box over a hexomino pattern: the box starts on square `root` in
 * the stated orientation and rolls over the squares in turn; the footprint on
 * each square is that face of the box. A pattern that is a cube net gives a
 * net of the cuboid; any other pattern gives six rectangles that do not fold.
 */
export function unfoldOver(cells: Cell[], dims: Vec, root: number, perm: (typeof PERMUTATIONS)[number]): NetRect[] | null {
  const top = Math.max(...cells.map((c) => c[1]));
  const grid = cells.map(([x, y]) => [x, top - y] as Cell);
  const rects: (NetRect | undefined)[] = Array(6).fill(undefined);
  const states: (Roll | undefined)[] = Array(6).fill(undefined);
  rects[root] = { x: 0, y: 0, w: dims[perm[0]], h: dims[perm[1]] };
  states[root] = startRoll(perm);
  const queue = [root];
  while (queue.length > 0) {
    const i = queue.shift()!;
    for (let j = 0; j < 6; j += 1) {
      if (rects[j]) continue;
      const dx = grid[j][0] - grid[i][0];
      const dy = grid[j][1] - grid[i][1];
      const dir: Dir | null = dx === 1 && dy === 0 ? 'E' : dx === -1 && dy === 0 ? 'W' : dy === 1 && dx === 0 ? 'N' : dy === -1 && dx === 0 ? 'S' : null;
      if (!dir) continue;
      rects[j] = landing(rects[i]!, states[i]!, dir, dims);
      states[j] = rolled(states[i]!, dir);
      queue.push(j);
    }
  }
  if (rects.some((r) => !r)) return null;
  const all = rects as NetRect[];
  const mx = Math.min(...all.map((r) => r.x));
  const my = Math.min(...all.map((r) => r.y));
  return all.map((r) => ({ ...r, x: r.x - mx, y: r.y - my }));
}

export const PERMS = PERMUTATIONS;

/** The proportions a box is drawn with: its own, but never thinner than a third of the longest edge (then the figure says it is not to scale). */
export function drawDimsFor(dims: Vec): { draw: Vec; scaled: boolean } {
  const longest = Math.max(...dims);
  const draw = dims.map((d) => Math.max(d / longest, 0.34)) as Vec;
  return { draw, scaled: draw.some((d, k) => d !== dims[k] / longest) };
}

export const netBounds = (rects: NetRect[]) => ({
  w: Math.max(...rects.map((r) => r.x + r.w)) - Math.min(...rects.map((r) => r.x)),
  h: Math.max(...rects.map((r) => r.y + r.h)) - Math.min(...rects.map((r) => r.y)),
});

// --- figures a question carries --------------------------------------------------------------------------------------------------

export type Tone = 'main' | 'accent' | 'warn';

export interface EdgeLabel {
  /** Edge name, such as `AB`. */
  edge: string;
  /** Printed: a length, or `?`. */
  text: string;
  /** The length it stands for (checked against the box). */
  value: number;
  tone?: Tone;
  /** The text is a letter such as `x` standing for the length (the drawing uses `value`). */
  symbolic?: boolean;
}

export interface NetDrawing {
  /** Printed above the net (`A`, `B` ...). */
  caption?: string;
  rects: NetRect[];
  /** Text inside a rectangle (a letter, a dice number, `?`). */
  faceText?: Record<number, string>;
  /** Shaded rectangles. */
  shaded?: number[];
  /** A length written on one side of a rectangle (checked against the rectangle). */
  sides?: { rect: number; side: Dir; text: string; value: number; tone?: Tone }[];
  /** A dashed square where a sixth face may go (candidate positions). */
  slots?: { id: string; rect: NetRect }[];
  /** Draw the unit grid inside each face: the net is drawn to scale and lengths can be counted. */
  grid?: boolean;
}

export type SolidFigure =
  | {
      kind: 'box';
      dims: Vec;
      /** Shown proportions, when the drawing is not to scale. */
      drawDims?: Vec;
      view: View;
      edgeLabels?: EdgeLabel[];
      shadeFaces?: string[];
      hiEdges?: string[];
      vertexLetters?: boolean;
      open?: boolean;
      /** Draw only what can be seen: no dashed edges, no hidden vertices. */
      hideHidden?: boolean;
      notToScale?: boolean;
      /**
       * Water in the tank, drawn up to `fraction` of the height (0 to 1, of the vertical edge).
       * `was` marks an earlier level with a dashed line and `object` draws a submerged solid on the bottom.
       */
      water?: { fraction: number; was?: number; object?: boolean };
      summary: string;
    }
  | {
      kind: 'voxels';
      cells: Voxel[];
      view: View;
      /** Cubes of a second tone (a layer, a part). */
      accent?: Voxel[];
      /** Heights printed in a plan under the picture. */
      plan?: number[][];
      summary: string;
    }
  | { kind: 'nets'; nets: NetDrawing[]; /** One net per row (wide nets). */ stacked?: boolean; summary: string };

const sideValueOk = (r: NetRect, side: Dir, value: number) => sideLength(r, side) === value;

/** Problems with a figure's data: a label that disagrees with the model, an unclear view, overlapping rectangles. */
export function solidFigureProblems(fig: SolidFigure): string[] {
  const out: string[] = [];
  if (fig.kind === 'box') {
    if (fig.dims.some((d) => !(d > 0))) out.push('box dimension not positive');
    if (!viewIsClear(fig.view)) out.push('a face is seen edge-on');
    for (const label of fig.edgeLabels ?? []) {
      const edge = EDGES.find((e) => e.name === label.edge);
      if (!edge) out.push(`no edge ${label.edge}`);
      else if (fig.dims[edge.axis] !== label.value) out.push(`label ${label.text} on ${label.edge} states ${label.value}, the edge is ${fig.dims[edge.axis]}`);
      else if (label.tone !== 'warn' && !label.symbolic && label.text !== String(label.value)) out.push(`label ${label.text} is not ${label.value}`);
    }
    if (fig.water) {
      const { fraction, was } = fig.water;
      if (!(fraction > 0 && fraction <= 1)) out.push(`water level ${fraction} is not between 0 and 1`);
      if (was !== undefined && !(was > 0 && was <= fraction)) out.push(`the earlier water level ${was} is not below the level ${fraction}`);    }
    for (const name of fig.shadeFaces ?? []) if (!FACE_NAMES.includes(name)) out.push(`no face ${name}`);
    for (const name of fig.hiEdges ?? []) if (!EDGES.some((e) => e.name === name)) out.push(`no edge ${name}`);
  } else if (fig.kind === 'voxels') {
    const keys = fig.cells.map(voxelKey);
    if (new Set(keys).size !== keys.length) out.push('duplicate cubes');
    if (fig.cells.some((v) => v.some((n) => !Number.isInteger(n) || n < 0))) out.push('cube off the grid');
    for (const v of fig.accent ?? []) if (!keys.includes(voxelKey(v))) out.push('accent cube not in the solid');
    if (!viewIsClear(fig.view)) out.push('a face is seen edge-on');
    if (fig.plan) {
      const fromPlan = voxelsFromPlan(fig.plan).map(voxelKey).sort().join('|');
      if (fromPlan !== [...keys].sort().join('|')) out.push('the plan does not match the cubes');
    }
  } else {
    for (const net of fig.nets) {
      for (let i = 0; i < net.rects.length; i += 1) for (let j = i + 1; j < net.rects.length; j += 1) if (rectsOverlap(net.rects[i], net.rects[j])) out.push('net rectangles overlap');
      for (const s of net.sides ?? []) {
        const r = net.rects[s.rect];
        if (!r) out.push('side label on a missing rectangle');
        else if (!sideValueOk(r, s.side, s.value)) out.push(`side label ${s.text} states ${s.value}, the side is ${sideLength(r, s.side)}`);
        else if (s.tone !== 'warn' && s.text !== String(s.value)) out.push(`side label ${s.text} is not ${s.value}`);
      }
      for (const slot of net.slots ?? []) if (net.rects.some((r) => rectsOverlap(r, slot.rect))) out.push('a candidate slot overlaps the net');
    }
  }
  return out;
}

import {
  areAdjacent,
  centroidOf,
  diagonalPlacement,
  dist,
  dot,
  fitToStage,
  isConvexPolygon,
  len,
  polygonDiagonals,
  reflexVertices,
  segmentKey,
  sub,
  validatePolygon,
  type DiagonalPlacement,
  type Pt,
} from '../../math';
import type { GeoScene, SceneSegment, ScenePoint } from '../../scene';
import { pickRandom, randomInt } from '../../../utils/seededRandom';

export type Random = () => number;

/** A polygon as an ordered list of vertex ids and stage coordinates. The list order IS the polygon order. */
export interface Poly {
  ids: string[];
  pts: Pt[];
  convex: boolean;
}

export type PolyShape = 'regular' | 'irregular' | 'concave' | 'symmetric';

const LETTER_SETS = ['ABCDEFGH', 'ABCDEFGH', 'ABCDEFGH', 'KLMNOPQR', 'PQRSTUVW', 'MNOPQRST'];

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function chooseIds(random: Random, n: number): string[] {
  const set = pickRandom(random, LETTER_SETS);
  return set.slice(0, n).split('');
}

export function ptSegDist(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a);
  const l2 = dot(ab, ab) || 1;
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return dist(p, { x: a.x + t * ab.x, y: a.y + t * ab.y });
}

/** Why this stage polygon is not clean enough to teach with (null = fine). */
export function polygonQuality(pts: readonly Pt[]): string | null {
  const n = pts.length;
  const check = validatePolygon(pts);
  if (!check.ok) return check.problem;
  for (let i = 0; i < n; i += 1) {
    if (dist(pts[i], pts[(i + 1) % n]) < 36) return 'shortSide';
    for (let j = i + 1; j < n; j += 1) if (dist(pts[i], pts[j]) < 30) return 'closeVertices';
  }
  for (let i = 0; i < n; i += 1) {
    const u = sub(pts[(i + n - 1) % n], pts[i]);
    const w = sub(pts[(i + 1) % n], pts[i]);
    const phi = (Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (len(u) * len(w))))) * 180) / Math.PI;
    if (phi < 28 || phi > 168) return 'angle';
    for (let j = 0; j < n; j += 1) {
      if (j === i || (j + 1) % n === i) continue;
      if (ptSegDist(pts[i], pts[j], pts[(j + 1) % n]) < 16) return 'nearSide';
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (areAdjacent(n, i, j)) continue;
      for (let k = 0; k < n; k += 1) {
        if (k === i || k === j) continue;
        if (ptSegDist(pts[k], pts[i], pts[j]) < 12) return 'nearDiagonal';
      }
    }
  }
  return null;
}

function ellipsePoints(n: number, random: Random, jitter: number, aspect: number): Pt[] {
  const step = (Math.PI * 2) / n;
  const phase = random() * Math.PI * 2;
  return Array.from({ length: n }, (_, i) => {
    const t = phase + i * step + (random() * 2 - 1) * jitter * step;
    return { x: Math.cos(t), y: aspect * Math.sin(t) };
  });
}

/** Mirror-symmetric convex polygon: pairs at equal heights make horizontal (or, once turned, vertical) diagonals. */
function symmetricPoints(n: number, random: Random, aspect: number): Pt[] {
  const even = n % 2 === 0;
  const pairs = even ? (n - 2) / 2 : (n - 1) / 2;
  // Angles from the top pole, spread over (0, π) for even (poles at 0 and π) or over (0, π] for odd.
  const span = even ? Math.PI : Math.PI * 0.82;
  const right: Pt[] = [];
  for (let j = 1; j <= pairs; j += 1) {
    const base = (j / (pairs + (even ? 1 : 0.5))) * span;
    const phi = base + (random() * 2 - 1) * 0.12 * (span / (pairs + 1));
    right.push({ x: Math.sin(phi), y: -aspect * Math.cos(phi) });
  }
  const top: Pt = { x: 0, y: -aspect };
  const bottom: Pt = { x: 0, y: aspect };
  const left = right.map((p) => ({ x: -p.x, y: p.y })).reverse();
  return even ? [top, ...right, bottom, ...left] : [top, ...right, ...left];
}

export type RotationSpec = 'upright' | 'tilted' | number;

function pickRotation(random: Random, spec: RotationSpec): number {
  if (typeof spec === 'number') return spec;
  if (spec === 'upright') return 0;
  // Tilted: stay clear of the multiples of 90 so the figure is clearly turned.
  for (;;) {
    const r = randomInt(random, 12, 348);
    const off = r % 90;
    if (off >= 14 && off <= 76) return r;
  }
}

export interface MakePolygonOptions {
  n: number;
  shape: PolyShape;
  rotation?: RotationSpec;
}

/** Builds a validated, well-spaced polygon fitted to the stage. Throws if no clean figure is found (a generator bug, never silent). */
export function makePolygon(random: Random, { n, shape, rotation = 'upright' }: MakePolygonOptions): Poly {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const aspect = 0.58 + random() * 0.42;
    let raw: Pt[];
    if (shape === 'regular') raw = ellipsePoints(n, random, 0, 1);
    else if (shape === 'irregular') raw = ellipsePoints(n, random, 0.2, aspect);
    else if (shape === 'symmetric') raw = symmetricPoints(n, random, aspect);
    else {
      raw = ellipsePoints(n, random, 0.15, aspect);
      // Push one vertex across the chord joining its neighbours: it becomes a reflex (dented) vertex.
      const k = randomInt(random, 0, n - 1);
      const prev = raw[(k + n - 1) % n];
      const next = raw[(k + 1) % n];
      const m = { x: (prev.x + next.x) / 2, y: (prev.y + next.y) / 2 };
      const g = -(0.25 + random() * 0.3);
      raw = raw.map((p, i) => (i === k ? { x: m.x + g * (p.x - m.x), y: m.y + g * (p.y - m.y) } : p));
    }
    const pts = fitToStage(raw, { rotation: pickRotation(random, rotation), size: 320, margin: 46 });
    if (polygonQuality(pts) !== null) continue;
    const convex = isConvexPolygon(pts);
    if (shape === 'concave' && (convex || reflexVertices(pts).length !== 1)) continue;
    if (shape !== 'concave' && !convex) continue;
    return { ids: chooseIds(random, n), pts, convex };
  }
  throw new Error(`makePolygon: no clean ${shape} ${n}-gon found`);
}

/** A concave polygon with at least one diagonal that is entirely outside, and at least one that is inside. */
export function concavePolygon(random: Random, ns: readonly number[]): Poly {
  for (let i = 0; i < 300; i += 1) {
    const poly = makePolygon(random, { n: pickRandom(random, ns), shape: 'concave', rotation: random() < 0.5 ? 'tilted' : 'upright' });
    const places = polygonDiagonals(poly.ids).map((key) => {
      const [a, b] = key.split('-');
      return diagonalPlacement(poly.pts, poly.ids.indexOf(a), poly.ids.indexOf(b));
    });
    if (places.includes('outside') && places.includes('inside')) return poly;
  }
  throw new Error('no concave polygon with an outside diagonal');
}

// ---------------------------------------------------------------- facts

export const sidesOf = (poly: Poly): string[] => poly.ids.map((id, i) => segmentKey(id, poly.ids[(i + 1) % poly.ids.length]));
export const diagonalsOf = (poly: Poly): string[] => polygonDiagonals(poly.ids);
export const indexOf = (poly: Poly, id: string): number => poly.ids.indexOf(id);
export const ptOf = (poly: Poly, id: string): Pt => poly.pts[poly.ids.indexOf(id)];

export function placementOf(poly: Poly, key: string): DiagonalPlacement {
  const [a, b] = key.split('-');
  return diagonalPlacement(poly.pts, poly.ids.indexOf(a), poly.ids.indexOf(b));
}

export function isHorizontal(poly: Poly, key: string): boolean {
  const [a, b] = key.split('-');
  const p = ptOf(poly, a);
  const q = ptOf(poly, b);
  return Math.abs(p.y - q.y) <= 1e-6;
}
export function isVertical(poly: Poly, key: string): boolean {
  const [a, b] = key.split('-');
  const p = ptOf(poly, a);
  const q = ptOf(poly, b);
  return Math.abs(p.x - q.x) <= 1e-6;
}

// ---------------------------------------------------------------- scenes

/** Direction (degrees, screen coordinates) pointing away from the polygon at vertex i, for the label. */
export function outwardAngle(pts: readonly Pt[], i: number): number {
  const n = pts.length;
  const p = pts[i];
  const u = sub(pts[(i + n - 1) % n], p);
  const w = sub(pts[(i + 1) % n], p);
  const s = { x: u.x / len(u) + w.x / len(w), y: u.y / len(u) + w.y / len(w) };
  const reflex = reflexVertices(pts).includes(i);
  const dir = reflex ? s : { x: -s.x, y: -s.y };
  return (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
}

export function vertexPoints(poly: Poly, labelled = true): ScenePoint[] {
  return poly.ids.map((id, i) => ({
    id,
    x: poly.pts[i].x,
    y: poly.pts[i].y,
    ...(labelled ? { label: id, labelAngle: outwardAngle(poly.pts, i) } : {}),
  }));
}

export interface SceneOptions {
  /** Draw the sides as separate selectable segments (ids are the segment keys) instead of one polygon outline. */
  asSides?: boolean;
  segments?: SceneSegment[];
  extraPoints?: ScenePoint[];
  labelled?: boolean;
}

export function buildScene(poly: Poly, { asSides = false, segments = [], extraPoints = [], labelled = true }: SceneOptions = {}): GeoScene {
  const sides: SceneSegment[] = asSides
    ? poly.ids.map((id, i) => {
        const next = poly.ids[(i + 1) % poly.ids.length];
        return { id: segmentKey(id, next), a: id, b: next };
      })
    : [];
  return {
    points: [...vertexPoints(poly, labelled), ...extraPoints],
    ...(asSides ? {} : { polygons: [{ id: 'poly', vertices: poly.ids }] }),
    segments: [...sides, ...segments],
  };
}

export const diagonalSegment = (key: string, extra: Partial<SceneSegment> = {}): SceneSegment => {
  const [a, b] = key.split('-');
  return { id: key, a, b, ...extra };
};

// ---------------------------------------------------------------- decoys

export interface Decoy {
  point: ScenePoint;
  segment: SceneSegment;
  from: string;
}

/**
 * A segment from a vertex to the middle of a side that does not touch that vertex: it looks like a diagonal
 * but one end is not a vertex. The end point carries no dot and no label.
 */
export function midSideDecoy(poly: Poly, random: Random, pointId = 'x'): Decoy | null {
  const n = poly.ids.length;
  const options: { v: number; s: number }[] = [];
  for (let v = 0; v < n; v += 1) {
    for (let s = 0; s < n; s += 1) {
      const e = (s + 1) % n;
      if (s === v || e === v) continue;
      if (dist(poly.pts[s], poly.pts[e]) < 70) continue;
      options.push({ v, s });
    }
  }
  for (const { v, s } of shuffle(random, options)) {
    const e = (s + 1) % n;
    const t = 0.38 + random() * 0.24;
    const m = { x: poly.pts[s].x + t * (poly.pts[e].x - poly.pts[s].x), y: poly.pts[s].y + t * (poly.pts[e].y - poly.pts[s].y) };
    const from = poly.pts[v];
    const d = sub(m, from);
    let ok = d.x !== 0 || d.y !== 0;
    for (let k = 0; k < n && ok; k += 1) {
      if (k === v) continue;
      if (ptSegDist(poly.pts[k], from, m) < 14) ok = false;
      // Not almost along an existing side or diagonal.
      const dk = sub(poly.pts[k], from);
      const cosA = dot(d, dk) / (len(d) * len(dk));
      if (cosA > Math.cos((9 * Math.PI) / 180)) ok = false;
    }
    if (!ok) continue;
    return {
      point: { id: pointId, x: m.x, y: m.y, dot: false },
      segment: { id: segmentKey(poly.ids[v], pointId), a: poly.ids[v], b: pointId },
      from: poly.ids[v],
    };
  }
  return null;
}

/** A segment from a vertex out into empty space to a point that is not a vertex. */
export function strayDecoy(poly: Poly, random: Random, vertex: number, pointId = 'y'): Decoy | null {
  const base = outwardAngle(poly.pts, vertex);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const turn = (random() < 0.5 ? -1 : 1) * (38 + random() * 14);
    const r = ((base + turn) * Math.PI) / 180;
    const length = 42 + random() * 14;
    const q = { x: poly.pts[vertex].x + Math.cos(r) * length, y: poly.pts[vertex].y + Math.sin(r) * length };
    if (q.x < 16 || q.x > 304 || q.y < 16 || q.y > 304) continue;
    let ok = true;
    for (let k = 0; k < poly.pts.length; k += 1) {
      if (ptSegDist(poly.pts[k], poly.pts[vertex], q) < 14 && k !== vertex) ok = false;
      if (k !== vertex && dist(q, poly.pts[k]) < 24) ok = false;
      const a = poly.pts[k];
      const b = poly.pts[(k + 1) % poly.pts.length];
      if (k !== vertex && (k + 1) % poly.pts.length !== vertex && ptSegDist(q, a, b) < 18) ok = false;
    }
    if (!ok) continue;
    return {
      point: { id: pointId, x: q.x, y: q.y, dot: false },
      segment: { id: segmentKey(poly.ids[vertex], pointId), a: poly.ids[vertex], b: pointId },
      from: poly.ids[vertex],
    };
  }
  return null;
}

// ---------------------------------------------------------------- scene legibility

const LABEL_DIST = 20;

/** Straight pieces of a scene (sides, segments); `segId` is set for scene segments. */
function pieces(scene: GeoScene): { segId: string | null; p: Pt; q: Pt }[] {
  const at = new Map(scene.points.map((p) => [p.id, p]));
  const out: { segId: string | null; p: Pt; q: Pt }[] = [];
  for (const s of scene.segments ?? []) out.push({ segId: s.id, p: at.get(s.a)!, q: at.get(s.b)! });
  for (const poly of scene.polygons ?? []) {
    const v = poly.vertices.map((id) => at.get(id)!);
    for (let i = 0; i < v.length; i += 1) out.push({ segId: null, p: v[i], q: v[(i + 1) % v.length] });
  }
  return out;
}

/** Positions at which letters / segment labels are drawn, mirroring GeoCanvas. */
export function labelAnchors(scene: GeoScene): { id: string; at: Pt; own: string[] }[] {
  const centre = centroidOf(scene.points);
  const at = new Map(scene.points.map((p) => [p.id, p]));
  const anchors: { id: string; at: Pt; own: string[] }[] = [];
  for (const p of scene.points) {
    if (!p.label) continue;
    const away = p.labelAngle !== undefined ? (p.labelAngle * Math.PI) / 180 : Math.atan2(p.y - centre.y, p.x - centre.x);
    anchors.push({ id: `point:${p.id}`, at: { x: p.x + Math.cos(away) * LABEL_DIST, y: p.y + Math.sin(away) * LABEL_DIST }, own: [] });
  }
  for (const s of scene.segments ?? []) {
    if (!s.label) continue;
    const a = at.get(s.a)!;
    const b = at.get(s.b)!;
    const l = dist(a, b) || 1;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    anchors.push({ id: `segment:${s.id}`, at: { x: m.x - ((b.y - a.y) / l) * 16, y: m.y + ((b.x - a.x) / l) * 16 }, own: [s.id] });
  }
  return anchors;
}

/** Null when every label is clear of lines, dots, other labels and the stage edge. */
export function sceneProblem(scene: GeoScene): string | null {
  const lines = pieces(scene);
  const dots = scene.points.filter((p) => p.dot !== false);
  for (const p of scene.points) if (p.x < 8 || p.x > 312 || p.y < 8 || p.y > 312) return `point ${p.id} near the edge`;
  const anchors = labelAnchors(scene);
  for (const a of anchors) {
    if (a.at.x < 12 || a.at.x > 308 || a.at.y < 12 || a.at.y > 308) return `${a.id} label leaves the stage`;
    for (const piece of lines) {
      if (piece.segId !== null && a.own.includes(piece.segId)) continue;
      if (ptSegDist(a.at, piece.p, piece.q) < 9) return `${a.id} label touches a line`;
    }
    for (const d of dots) if (dist(a.at, d) < 13 && a.id !== `point:${d.id}`) return `${a.id} label touches a dot`;
  }
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) if (dist(anchors[i].at, anchors[j].at) < 22) return `${anchors[i].id} and ${anchors[j].id} labels overlap`;
  }
  return null;
}

/** Retries a generator until its scene is legible. */
export function untilLegible<T extends { scene: GeoScene }>(make: () => T, tries = 60): T {
  let last = '';
  for (let i = 0; i < tries; i += 1) {
    const value = make();
    const problem = sceneProblem(value.scene);
    if (problem === null) return value;
    last = problem;
  }
  throw new Error(`no legible scene after ${tries} tries: ${last}`);
}

export const NAMES: Record<number, string> = { 3: 'triangle', 4: 'quadrilateral', 5: 'pentagon', 6: 'hexagon', 7: 'heptagon' };

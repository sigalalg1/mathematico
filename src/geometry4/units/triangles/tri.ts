/**
 * Triangle generation and scene building for the Triangles unit.
 *
 * Every triangle is built from exact design-space coordinates whose class is
 * known by construction (equal legs, a right angle at the origin, angles from
 * the law of sines, ...), then rotated, mirrored and scaled into the stage.
 * The class is always re-derived from the final coordinates with
 * `classifyTriangle`, and visual-identification triangles must also pass
 * `visualMargins` (no near-90 degree angle, no near-equal sides).
 */
import { classifyTriangle, dist, fitToStage, type AngleClass, type Pt, type SideClass } from '../../math';
import { segmentKey } from '../../math';
import type { GeoScene, SceneAngle, SceneSegment, ScenePoint } from '../../scene';
import type { Geo4Random } from '../../question';

export type Cell = { sides: SideClass; angles: AngleClass };
export const SIDE_KINDS: SideClass[] = ['scalene', 'isosceles', 'equilateral'];
export const ANGLE_KINDS: AngleClass[] = ['acute', 'right', 'obtuse'];
export const ALL_CELLS: Cell[] = SIDE_KINDS.flatMap((sides) => ANGLE_KINDS.map((angles) => ({ sides, angles })));
export const POSSIBLE_CELLS: Cell[] = ALL_CELLS.filter((c) => !(c.sides === 'equilateral' && c.angles !== 'acute'));
export const cellKey = (c: Cell): string => `${c.sides}.${c.angles}`;

export const rand = (random: Geo4Random, lo: number, hi: number): number => lo + random() * (hi - lo);
export const pick = <T,>(random: Geo4Random, items: readonly T[]): T => items[Math.floor(random() * items.length) % items.length];
export function shuffle<T>(random: Geo4Random, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const deg = (d: number) => (d * Math.PI) / 180;

/** Triangle from its three angles (degrees, summing to 180) by the law of sines. Vertex 0 sits at the origin. */
export function fromAngles(a: number, b: number, c: number): Pt[] {
  const sb = Math.sin(deg(b));
  const sc = Math.sin(deg(c));
  // side opposite vertex B is `sb` (from vertex 0 to vertex 2), opposite C is `sc` (from vertex 0 to vertex 1).
  return [
    { x: 0, y: 0 },
    { x: sc, y: 0 },
    { x: sb * Math.cos(deg(a)), y: sb * Math.sin(deg(a)) },
  ];
}

/** Triangle from three side lengths (they must satisfy the strict triangle inequality). */
export function fromLengths(a: number, b: number, c: number): Pt[] {
  // sides: a opposite vertex 0, b opposite vertex 1, c opposite vertex 2.  Vertex 0 and 1 are joined by c.
  // place P0=(0,0), P1=(c,0); P2 is b from P0 and a from P1.
  const x = (b * b + c * c - a * a) / (2 * c);
  const y = Math.sqrt(Math.max(0, b * b - x * x));
  return [
    { x: 0, y: 0 },
    { x: c, y: 0 },
    { x, y },
  ];
}

const sortedLengths = (pts: readonly Pt[]): number[] => [dist(pts[1], pts[2]), dist(pts[0], pts[2]), dist(pts[0], pts[1])].sort((p, q) => p - q);

/** Largest ratio a/b over the distinct sorted sides that are not exactly equal must be >= `ratio`. */
function sidesWellSeparated(pts: readonly Pt[], ratio: number): boolean {
  const l = sortedLengths(pts);
  for (let i = 0; i < 3; i += 1) for (let j = i + 1; j < 3; j += 1) if (l[j] / l[i] < ratio) return false;
  return true;
}

function interiorAngles(pts: readonly Pt[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const p = pts[i];
    const u = pts[(i + 1) % 3];
    const v = pts[(i + 2) % 3];
    const a = Math.atan2(u.y - p.y, u.x - p.x);
    const b = Math.atan2(v.y - p.y, v.x - p.x);
    let d = Math.abs(a - b);
    if (d > Math.PI) d = 2 * Math.PI - d;
    out.push((d * 180) / Math.PI);
  }
  return out;
}
export const angleDegrees = interiorAngles;

export interface Margins {
  ok: boolean;
  /** Smallest distance in degrees of any angle from 90 that is not exactly right. */
  nearRight: number;
  /** Smallest relative gap between two sides that are not exactly equal. */
  nearEqual: number;
  minSide: number;
  minAngle: number;
}

/** Is the triangle unambiguous to the eye? Exact equalities / right angles are fine; "nearly" is not. */
export function visualMargins(pts: readonly Pt[]): Margins {
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  const angles = interiorAngles(pts);
  const exactRight = info.angles === 'right';
  let nearRight = 90;
  for (const a of angles) {
    const d = Math.abs(a - 90);
    if (exactRight && d < 1e-6) continue;
    nearRight = Math.min(nearRight, d);
  }
  const l = info.lengths;
  let nearEqual = 1;
  for (let i = 0; i < 3; i += 1) {
    for (let j = i + 1; j < 3; j += 1) {
      const gap = Math.abs(l[i] - l[j]) / Math.max(l[i], l[j]);
      if (gap < 1e-6) continue;
      nearEqual = Math.min(nearEqual, gap);
    }
  }
  const minSide = Math.min(...l);
  const minAngle = Math.min(...angles);
  return { ok: nearRight >= 10 && nearEqual >= 0.08 && minSide >= 60 && minAngle >= 24, nearRight, nearEqual, minSide, minAngle };
}

/** Design-space triangle (unit-ish size) of the requested kind. Throws for the impossible cells. */
export function designTriangle(cell: Cell, random: Geo4Random): Pt[] {
  const { sides, angles } = cell;
  if (sides === 'equilateral') {
    if (angles !== 'acute') throw new Error('an equilateral triangle is always acute');
    return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: Math.sqrt(3) / 2 }];
  }
  if (sides === 'isosceles') {
    if (angles === 'right') return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
    // apex on the axis of symmetry at height r (half-base is 1)
    const r = angles === 'acute' ? (random() < 0.5 ? rand(random, 1.25, 1.45) : rand(random, 2.1, 3.1)) : rand(random, 0.5, 0.72);
    return [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: r }];
  }
  // scalene
  if (angles === 'right') {
    const ratio = rand(random, 1.35, 2.15);
    return random() < 0.5 ? [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: ratio }] : [{ x: 0, y: 0 }, { x: ratio, y: 0 }, { x: 0, y: 1 }];
  }
  for (let attempt = 0; attempt < 400; attempt += 1) {
    let a: number;
    let b: number;
    let c: number;
    if (angles === 'acute') {
      a = rand(random, 40, 78);
      b = rand(random, 40, 78);
      c = 180 - a - b;
      if (c < 40 || c > 78) continue;
    } else {
      a = rand(random, 106, 136);
      b = rand(random, 24, 50);
      c = 180 - a - b;
      if (c < 24 || Math.abs(b - c) < 9) continue;
    }
    const pts = fromAngles(a, b, c);
    if (!sidesWellSeparated(pts, 1.14)) continue;
    return pts;
  }
  return angles === 'acute' ? fromAngles(50, 60, 70) : fromAngles(115, 40, 25);
}

export interface PlaceOptions {
  rotation?: number;
  mirror?: boolean;
  margin?: number;
  size?: number;
  /** Cell centre offset when several triangles share one stage. */
  offset?: Pt;
  /** Rotate the vertex order so the same shape does not always start at the same corner. */
  shift?: number;
}

/** Rotate, mirror, scale and centre a design triangle into a `size` stage. */
export function place(design: readonly Pt[], opts: PlaceOptions = {}): Pt[] {
  const { rotation = 0, mirror = false, margin = 55, size = 320, offset = { x: 0, y: 0 }, shift = 0 } = opts;
  const mirrored = design.map((p) => ({ x: mirror ? -p.x : p.x, y: p.y }));
  const fitted = fitToStage(mirrored, { rotation, size, margin }).map((p) => ({ x: p.x + offset.x, y: p.y + offset.y }));
  return [0, 1, 2].map((i) => fitted[(i + shift) % 3]);
}

export interface RandomPlacement extends PlaceOptions {
  rotation: number;
  mirror: boolean;
  margin: number;
  shift: number;
}

/** Random rotation / mirror / size / vertex order. `avoidAxes` keeps sides from lying nearly horizontal or vertical. */
export function randomPlacement(random: Geo4Random, opts: { avoidAxes?: boolean; sizeSpread?: number } = {}): RandomPlacement {
  let rotation = rand(random, 0, 360);
  if (opts.avoidAxes) {
    for (let i = 0; i < 20 && Math.abs(((rotation % 90) + 90) % 90 - 45) > 30; i += 1) rotation = rand(random, 0, 360);
  }
  return { rotation, mirror: random() < 0.5, margin: 48 + random() * (opts.sizeSpread ?? 34), shift: Math.floor(random() * 3) };
}

/** A fully placed triangle of the given cell that passes the visual-margin check. */
export function makeTriangle(cell: Cell, random: Geo4Random, opts: { avoidAxes?: boolean; size?: number; margin?: number; offset?: Pt; checkMargins?: boolean } = {}): Pt[] {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const design = designTriangle(cell, random);
    const placement = randomPlacement(random, { avoidAxes: opts.avoidAxes });
    const pts = place(design, {
      ...placement,
      size: opts.size,
      offset: opts.offset,
      margin: opts.margin ?? placement.margin,
    });
    const info = classifyTriangle(pts[0], pts[1], pts[2]);
    if (!info.valid || info.sides !== cell.sides || info.angles !== cell.angles) continue;
    if (opts.checkMargins !== false) {
      const m = visualMargins(pts);
      // Small thumbnails are scaled down later, so judge the shape (side ratios and angles) and ignore the pixel size there.
      if (m.nearRight < 10 || m.nearEqual < 0.08 || m.minAngle < 24) continue;
      if (opts.size === undefined && m.minSide < 60) continue;
    }
    return pts;
  }
  throw new Error(`could not place a ${cell.sides}/${cell.angles} triangle`);
}

export const classOf = (pts: readonly Pt[]) => classifyTriangle(pts[0], pts[1], pts[2]);
export const cellOf = (pts: readonly Pt[]): { sides: SideClass; angles: AngleClass } => {
  const i = classOf(pts);
  return { sides: i.sides, angles: i.angles };
};

// ------------------------------------------------------------------ scenes

const LETTER_SETS = ['ABC', 'DEF', 'KLM', 'PQR', 'XYZ', 'GHJ'];
export const pickLetters = (random: Geo4Random): string[] => LETTER_SETS[Math.floor(random() * LETTER_SETS.length)].split('');

/** Direction (degrees, screen axes) pointing away from the triangle along the bisector at vertex i: a label there never touches a side. */
export function outwardAngle(pts: readonly Pt[], i: number): number {
  const p = pts[i];
  const u = pts[(i + 1) % 3];
  const v = pts[(i + 2) % 3];
  const lu = dist(p, u);
  const lv = dist(p, v);
  if (lu === 0 || lv === 0) return -90;
  const bx = (u.x - p.x) / lu + (v.x - p.x) / lv;
  const by = (u.y - p.y) / lu + (v.y - p.y) / lv;
  return (Math.atan2(-by, -bx) * 180) / Math.PI;
}

export interface TriSceneOptions {
  /** Ids/labels of the three vertices. Default: letters, labelled. */
  letters?: string[];
  /** false = no vertex labels (point ids still unique). */
  labels?: boolean;
  /** Tick count (1-3) per side, indexed by the side OPPOSITE vertex i. */
  ticks?: (1 | 2 | 3 | undefined)[];
  /** Text per side, indexed by the side opposite vertex i (a length). */
  lengths?: (string | undefined)[];
  /** Square right-angle marker where the angle is exactly right. */
  rightMarker?: boolean;
  /** Angle objects to add, per vertex index: 'arc' | 'right', with optional text (degrees). */
  angles?: ({ marker: 'arc' | 'right'; label?: string } | undefined)[];
  /** Vertex label text overrides (e.g. "40°"). */
  vertexText?: (string | undefined)[];
  /** Draw the dots (default true). */
  dots?: boolean;
  /** Prefix for object ids, for several triangles in one scene. */
  prefix?: string;
}

/** The side opposite vertex i joins vertices i+1 and i+2. */
export const sideIds = (letters: readonly string[]): string[] => [0, 1, 2].map((i) => segmentKey(letters[(i + 1) % 3], letters[(i + 2) % 3]));

export function triangleScene(pts: readonly Pt[], opts: TriSceneOptions = {}): GeoScene {
  const { prefix = '', labels = true, dots = true } = opts;
  const letters = (opts.letters ?? ['A', 'B', 'C']).map((l) => `${prefix}${l}`);
  const centre = { x: (pts[0].x + pts[1].x + pts[2].x) / 3, y: (pts[0].y + pts[1].y + pts[2].y) / 3 };
  const points: ScenePoint[] = pts.map((p, i) => ({
    id: letters[i],
    x: p.x,
    y: p.y,
    dot: dots,
    label: opts.vertexText?.[i] ?? (labels ? (opts.letters ?? ['A', 'B', 'C'])[i] : undefined),
    labelAngle: outwardAngle(pts, i),
  }));
  const segments: SceneSegment[] = [0, 1, 2].map((i) => {
    const a = (i + 1) % 3;
    const b = (i + 2) % 3;
    // Order the ends so the label's normal (rotate a->b by +90 degrees) points away from the centre.
    const mid = { x: (pts[a].x + pts[b].x) / 2, y: (pts[a].y + pts[b].y) / 2 };
    const d = { x: pts[b].x - pts[a].x, y: pts[b].y - pts[a].y };
    const normalOut = (-d.y) * (mid.x - centre.x) + d.x * (mid.y - centre.y) > 0;
    const [from, to] = normalOut ? [a, b] : [b, a];
    return {
      id: segmentKey(letters[a], letters[b]),
      a: letters[from],
      b: letters[to],
      ticks: opts.ticks?.[i],
      label: opts.lengths?.[i],
    };
  });
  const angles: SceneAngle[] = [];
  for (let i = 0; i < 3; i += 1) {
    const spec = opts.angles?.[i] ?? (opts.rightMarker && classOf(pts).angles === 'right' && Math.abs(angleDegrees(pts)[i] - 90) < 1e-6 ? { marker: 'right' as const } : undefined);
    if (spec) angles.push({ id: `${prefix}angle-${(opts.letters ?? ['A', 'B', 'C'])[i]}`, vertex: letters[i], a: letters[(i + 1) % 3], b: letters[(i + 2) % 3], marker: spec.marker, label: spec.label });
  }
  return { points, segments, angles: angles.length ? angles : undefined };
}

/** Which vertex index holds the right angle (or -1). */
export function rightAngleVertex(pts: readonly Pt[]): number {
  return angleDegrees(pts).findIndex((a) => Math.abs(a - 90) < 1e-6);
}
export function obtuseAngleVertex(pts: readonly Pt[]): number {
  return angleDegrees(pts).findIndex((a) => a > 90 + 1e-6);
}

/** Tick counts that mark exactly the equal sides (a different count for each different length). Indexed by opposite vertex. */
export function tickMarks(pts: readonly Pt[]): (1 | 2 | 3)[] {
  const info = classOf(pts);
  const l = info.lengths;
  const groups: number[][] = [];
  l.forEach((len, i) => {
    const g = groups.find((grp) => Math.abs(l[grp[0]] - len) <= 1e-6 * Math.max(1, len));
    if (g) g.push(i);
    else groups.push([i]);
  });
  // The biggest group gets one tick, the next two, ... (so equal sides are always the ones with equal counts).
  groups.sort((x, y) => y.length - x.length);
  const out: (1 | 2 | 3)[] = [1, 1, 1];
  groups.forEach((g, gi) => g.forEach((i) => (out[i] = (gi + 1) as 1 | 2 | 3)));
  return out;
}

// ----------------------------------------------------------- label checking

const LABEL_OFFSET = 20;
const SEGMENT_LABEL_OFFSET = 16;

export interface LabelSpot {
  kind: 'vertex' | 'segment' | 'angle';
  id: string;
  x: number;
  y: number;
}

/** Where GeoCanvas puts every text label of the scene (mirrors its placement rules), for overlap tests. */
export function labelSpots(scene: GeoScene): LabelSpot[] {
  const byId = new Map(scene.points.map((p) => [p.id, p]));
  const cx = scene.points.reduce((s, p) => s + p.x, 0) / (scene.points.length || 1);
  const cy = scene.points.reduce((s, p) => s + p.y, 0) / (scene.points.length || 1);
  const spots: LabelSpot[] = [];
  for (const p of scene.points) {
    if (!p.label) continue;
    const away = p.labelAngle !== undefined ? (p.labelAngle * Math.PI) / 180 : Math.atan2(p.y - cy, p.x - cx);
    spots.push({ kind: 'vertex', id: p.id, x: p.x + Math.cos(away) * LABEL_OFFSET, y: p.y + Math.sin(away) * LABEL_OFFSET });
  }
  for (const s of scene.segments ?? []) {
    if (!s.label) continue;
    const a = byId.get(s.a)!;
    const b = byId.get(s.b)!;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    spots.push({ kind: 'segment', id: s.id, x: (a.x + b.x) / 2 + (-(b.y - a.y) / l) * SEGMENT_LABEL_OFFSET, y: (a.y + b.y) / 2 + ((b.x - a.x) / l) * SEGMENT_LABEL_OFFSET });
  }
  return spots;
}

export function distanceToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Labels are readable: apart from each other, clear of every line, inside the stage. */
export function labelsAreClear(scene: GeoScene, stage = 320): boolean {
  const spots = labelSpots(scene);
  const byId = new Map(scene.points.map((p) => [p.id, p]));
  for (let i = 0; i < spots.length; i += 1) {
    const s = spots[i];
    if (s.x < 14 || s.y < 14 || s.x > stage - 14 || s.y > stage - 14) return false;
    for (let j = i + 1; j < spots.length; j += 1) if (Math.hypot(s.x - spots[j].x, s.y - spots[j].y) < 26) return false;
    for (const seg of scene.segments ?? []) {
      if (seg.id === s.id) continue;
      if (distanceToSegment(s, byId.get(seg.a)!, byId.get(seg.b)!) < 11) return false;
    }
    for (const p of scene.points) if (p.id !== s.id && p.dot !== false && Math.hypot(s.x - p.x, s.y - p.y) < 14) return false;
  }
  return true;
}

export const isInsideStage = (pts: readonly Pt[], margin = 20, stage = 320): boolean => pts.every((p) => p.x >= margin && p.y >= margin && p.x <= stage - margin && p.y <= stage - margin);

// ------------------------------------------------------- several triangles

export interface Layout {
  cols: number;
  rows: number;
}

/** Offsets and size of each cell of a cols x rows layout in the 320 stage. */
export function cellBoxes(layout: Layout, stage = 320): { offset: Pt; size: number }[] {
  const w = stage / layout.cols;
  const h = stage / layout.rows;
  const size = Math.min(w, h);
  const boxes: { offset: Pt; size: number }[] = [];
  for (let r = 0; r < layout.rows; r += 1) for (let c = 0; c < layout.cols; c += 1) boxes.push({ offset: { x: c * w + (w - size) / 2, y: r * h + (h - size) / 2 }, size });
  return boxes;
}

/** Several unlabelled triangles in one scene, one polygon each (ids `t1`, `t2`, ...). */
export function triangleSet(triangles: readonly (readonly Pt[])[]): GeoScene {
  const points: ScenePoint[] = [];
  const polygons = triangles.map((pts, i) => {
    const ids = pts.map((_, k) => `t${i + 1}-${k}`);
    pts.forEach((p, k) => points.push({ id: ids[k], x: p.x, y: p.y, dot: false }));
    return { id: `t${i + 1}`, vertices: ids };
  });
  return { points, polygons };
}

/** Thumbnail scene for one triangle inside a choice option. */
export function thumbScene(pts: readonly Pt[], opts: { ticks?: boolean; rightMarker?: boolean } = {}): GeoScene {
  const scene = triangleScene(pts, { labels: false, dots: false, ticks: opts.ticks ? tickMarks(pts) : undefined, rightMarker: opts.rightMarker });
  return scene;
}

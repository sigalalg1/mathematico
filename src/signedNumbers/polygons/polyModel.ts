/**
 * G7A-09: the figure model for triangles and quadrilaterals.
 *
 * A figure is plain data: points with real coordinates, the closed outline of
 * the polygon, extra segments (a diagonal, an extended side, the edges of a fan
 * of triangles), tick marks and labels on sides, and angle marks (an arc at a
 * vertex between two rays). The drawing is made from the coordinates only, and
 * `figureProblems` measures the drawing back: an angle mark must have the value
 * it states, sides with the same number of ticks must be equally long, stated
 * side lengths must be in proportion, a polygon must be simple (and an interior
 * mark must be the interior angle, reflex included), and every label must have
 * room. A question whose figure fails any of this is never shown.
 */

export const VIEW = 260;
export const PAD = 30;

export interface PolyPoint {
  id: string;
  x: number;
  y: number;
}

export type Tone = 'main' | 'accent' | 'warn' | 'alt';

export interface PolySegment {
  a: string;
  b: string;
  /** Drawn dashed (an extended side, a construction line). */
  dashed?: boolean;
}

/** Tick marks (equal sides) and/or a written length on a drawn segment. */
export interface SideMark {
  a: string;
  b: string;
  ticks?: number;
  label?: string;
  /** The length the label states, in the same unit for every labelled side (checked against the drawing). */
  value?: number;
  tone?: Tone;
}

/** The angle at `at` between the rays towards `from` and `to`: the smaller one, or the larger (`long`). */
export interface AngleMark {
  at: string;
  from: string;
  to: string;
  sweep?: 'short' | 'long';
  /** The measure the mark stands for, in degrees. */
  value: number;
  /** Text printed by the arc (`40°`, `?`, `x`). No label: just the arc, ticks or right-angle sign. */
  label?: string;
  /** Equal angles carry the same number of ticks. */
  ticks?: number;
  right?: boolean;
  tone?: Tone;
  fill?: boolean;
  /** Arc radius step, for angles that share a vertex and overlap. */
  level?: number;
  /** This mark is the interior angle of the polygon at `at` (checked, reflex included). */
  interior?: boolean;
}

/** An area made of whole polygons (by their point ids) with other polygons cut out of it. */
export interface RegionSpec {
  add: string[][];
  sub?: string[][];
}

/**
 * A number the question states or asks about the drawing (G7A-11): an area, a
 * length or a perimeter, in the figure's own unit. `figureProblems` measures
 * the drawing back and the number must agree. `ask` is the one the student
 * works out (the tests compare it with the right answer); `given` is stated.
 */
export type Measure =
  | { kind: 'area'; region: RegionSpec; value: number; role: 'ask' | 'given' }
  | { kind: 'length'; a: string; b: string; value: number; role: 'ask' | 'given' }
  /** The total length round one or more closed loops (a ring has two). */
  | { kind: 'perimeter'; loops: string[][]; value: number; role: 'ask' | 'given' };

export interface PolyFigure {
  points: PolyPoint[];
  /** Polygons cut out of the outline (a hole): drawn unshaded, with their own edges. */
  holes?: string[][];
  /** Numbers about the drawing that the tests and `figureProblems` check by measuring it. */
  measures?: Measure[];
  /** Picture units per one unit of length, when the figure was built from exact coordinates. */
  pxPerUnit?: number;
  /** The polygon's vertices in order (closed). Leave out for figures that are not one polygon. */
  outline?: string[];
  segments?: PolySegment[];
  sides?: SideMark[];
  angles: AngleMark[];
  /** Replace the marks with the same rays once the student has answered (the `?` becomes a number). */
  reveal?: AngleMark[];
  /** The angle the question asks for (measured by the tests). */
  ask?: { at: string; from: string; to: string; sweep?: 'short' | 'long' };
  /** The side the question asks the length of, or `perimeter` for the whole outline (measured by the tests). */
  askSide?: { a: string; b: string } | 'perimeter';
  /** Vertices whose letter is not printed. */
  unnamed?: string[];
  /** The figure is a deliberate non-polygon: its outline crosses itself. */
  crossing?: boolean;
  /** Drawn only as a sketch: stated numbers are not checked against the drawing. */
  notToScale?: boolean;
  summary?: string;
}

const RAD = Math.PI / 180;
const EPS = 1e-6;

export const pointOf = (figure: PolyFigure, id: string): PolyPoint => {
  const found = figure.points.find((point) => point.id === id);
  if (!found) throw new Error(`no point ${id}`);
  return found;
};

const sub = (p: PolyPoint, q: PolyPoint) => ({ x: p.x - q.x, y: p.y - q.y });
const len = (v: { x: number; y: number }) => Math.hypot(v.x, v.y);
const unit = (v: { x: number; y: number }) => {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l };
};
const cross = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.y - a.y * b.x;
const dot = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.x + a.y * b.y;

export const lengthOf = (figure: PolyFigure, a: string, b: string): number => len(sub(pointOf(figure, a), pointOf(figure, b)));

/** The angle between two rays from `at`, 0 to 180 (exact up to rounding). */
export function angleBetween(figure: PolyFigure, at: string, from: string, to: string): number {
  const o = pointOf(figure, at);
  const u = unit(sub(pointOf(figure, from), o));
  const w = unit(sub(pointOf(figure, to), o));
  return Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) / RAD;
}

/** The measure of a mark as drawn. */
export function markMeasure(figure: PolyFigure, mark: Pick<AngleMark, 'at' | 'from' | 'to' | 'sweep'>): number {
  const short = angleBetween(figure, mark.at, mark.from, mark.to);
  return mark.sweep === 'long' ? 360 - short : short;
}

/** Twice the signed area, positive when the outline runs counter-clockwise on the page's own coordinates. */
export function signedArea2(points: { x: number; y: number }[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    total += p.x * q.y - q.x * p.y;
  }
  return total;
}

/** The interior angle of the outline at each vertex (reflex angles are over 180). */
export function interiorAngles(figure: PolyFigure): Record<string, number> {
  const ids = figure.outline ?? [];
  const pts = ids.map((id) => pointOf(figure, id));
  const orientation = Math.sign(signedArea2(pts)) || 1;
  const out: Record<string, number> = {};
  ids.forEach((id, i) => {
    const v = pts[i];
    const u = unit(sub(pts[(i + ids.length - 1) % ids.length], v));
    const w = unit(sub(pts[(i + 1) % ids.length], v));
    // Turn from the next neighbour to the previous one, the way the interior lies for this orientation.
    let turn = Math.atan2(cross(w, u), dot(w, u)) / RAD;
    if (turn < 0) turn += 360;
    out[id] = orientation > 0 ? turn : 360 - turn;
  });
  return out;
}

/** The angles of an outline, in order. */
export const interiorList = (figure: PolyFigure): number[] => (figure.outline ?? []).map((id) => interiorAngles(figure)[id]);

export const isConvex = (figure: PolyFigure): boolean => interiorList(figure).every((angle) => angle < 180 - EPS);

export function perimeterOf(figure: PolyFigure): number {
  const ids = figure.outline ?? [];
  return ids.reduce((sum, id, i) => sum + lengthOf(figure, id, ids[(i + 1) % ids.length]), 0);
}

// --- segments and points ------------------------------------------------------------------------------------------

export function drawnSegments(figure: PolyFigure): [string, string][] {
  const out: [string, string][] = [];
  const ids = figure.outline ?? [];
  ids.forEach((id, i) => out.push([id, ids[(i + 1) % ids.length]]));
  for (const hole of figure.holes ?? []) hole.forEach((id, i) => out.push([id, hole[(i + 1) % hole.length]]));
  for (const segment of figure.segments ?? []) out.push([segment.a, segment.b]);
  return out;
}

// --- measuring a drawing (G7A-11) ---------------------------------------------------------------------------------

/** The area of a polygon given by its point ids, in picture units squared. */
export const polygonPx2 = (figure: PolyFigure, ids: string[]): number => Math.abs(signedArea2(ids.map((id) => pointOf(figure, id)))) / 2;

/** Picture units per unit of length: from the exact construction, or from the first side whose length is stated. */
export function unitScale(figure: PolyFigure): number | null {
  if (figure.pxPerUnit) return figure.pxPerUnit;
  const stated = (figure.sides ?? []).find((side) => side.value !== undefined && side.value > 0);
  return stated ? lengthOf(figure, stated.a, stated.b) / stated.value! : null;
}

/** What the drawing measures for one `Measure`, in the figure's own units. */
export function measuredValue(figure: PolyFigure, measure: Measure, scale: number): number {
  if (measure.kind === 'length') return lengthOf(figure, measure.a, measure.b) / scale;
  if (measure.kind === 'perimeter') return measure.loops.reduce((total, ids) => total + ids.reduce((sum, id, i) => sum + lengthOf(figure, id, ids[(i + 1) % ids.length]), 0), 0) / scale;
  const total = measure.region.add.reduce((sum, ids) => sum + polygonPx2(figure, ids), 0) - (measure.region.sub ?? []).reduce((sum, ids) => sum + polygonPx2(figure, ids), 0);
  return total / (scale * scale);
}

/** Every number the figure states or asks that its drawing does not have. */
export function measureProblems(figure: PolyFigure): string[] {
  if (!figure.measures || figure.measures.length === 0 || figure.notToScale) return [];
  const scale = unitScale(figure);
  if (!scale) return ['a measured number needs a stated length or an exact scale'];
  const problems: string[] = [];
  for (const measure of figure.measures) {
    const got = measuredValue(figure, measure, scale);
    if (Math.abs(got - measure.value) > 1e-6 * Math.max(1, Math.abs(measure.value))) problems.push(`the drawing measures ${got} but the figure says ${measure.value} (${measure.kind})`);
  }
  return problems;
}

function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const ab = { x: b.x - a.x, y: b.y - a.y };
  const l2 = ab.x * ab.x + ab.y * ab.y;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2));
  return Math.hypot(p.x - (a.x + t * ab.x), p.y - (a.y + t * ab.y));
}

function properlyCross(a: PolyPoint, b: PolyPoint, c: PolyPoint, d: PolyPoint): boolean {
  const d1 = cross(sub(b, a), sub(c, a));
  const d2 = cross(sub(b, a), sub(d, a));
  const d3 = cross(sub(d, c), sub(a, c));
  const d4 = cross(sub(d, c), sub(b, c));
  return d1 * d2 < -EPS && d3 * d4 < -EPS;
}

/** True when two edges of the outline that do not share a vertex cross. */
export function outlineCrosses(figure: PolyFigure): boolean {
  const ids = figure.outline ?? [];
  const n = ids.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (properlyCross(pointOf(figure, ids[i]), pointOf(figure, ids[(i + 1) % n]), pointOf(figure, ids[j]), pointOf(figure, ids[(j + 1) % n]))) return true;
    }
  }
  return false;
}

export function insidePolygon(p: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// --- angle marks ------------------------------------------------------------------------------------------------------

export const ARC_BASE = 20;
export const ARC_STEP = 8;
export const arcRadius = (level = 0): number => ARC_BASE + ARC_STEP * level;

/** The mathematical (y up) direction of a ray, degrees in [0, 360). */
const direction = (figure: PolyFigure, at: string, to: string): number => {
  const v = sub(pointOf(figure, to), pointOf(figure, at));
  return (((Math.atan2(-v.y, v.x) / RAD) % 360) + 360) % 360;
};

/** Where the arc of a mark starts (counter-clockwise on the screen) and how far it runs. */
export function arcSpan(figure: PolyFigure, mark: Pick<AngleMark, 'at' | 'from' | 'to' | 'sweep'>): { start: number; span: number } {
  const a = direction(figure, mark.at, mark.from);
  const b = direction(figure, mark.at, mark.to);
  const ccw = (((b - a) % 360) + 360) % 360; // counter-clockwise from the first ray to the second
  const shortIsCcw = ccw <= 180;
  const short = shortIsCcw ? ccw : 360 - ccw;
  const start = shortIsCcw ? a : b;
  return mark.sweep === 'long' ? { start: (start + short) % 360, span: 360 - short } : { start, span: short };
}

const sameRays = (a: Pick<AngleMark, 'at' | 'from' | 'to'>, b: Pick<AngleMark, 'at' | 'from' | 'to'>): boolean =>
  a.at === b.at && ((a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from));

/** The marks shown: the revealed ones take the place of the marks on the same rays. */
export function shownMarks(figure: PolyFigure, revealed: boolean): AngleMark[] {
  if (!revealed || !figure.reveal) return figure.angles;
  const replaced = figure.angles.filter((mark) => !figure.reveal!.some((r) => sameRays(r, mark)));
  return [...replaced, ...figure.reveal];
}

function spansOverlap(a: { start: number; span: number }, b: { start: number; span: number }): boolean {
  const inside = (x: number, s: { start: number; span: number }) => (((x - s.start) % 360) + 360) % 360 < s.span - EPS;
  const mid = (s: { start: number; span: number }) => s.start + s.span / 2;
  return inside(mid(a), b) || inside(mid(b), a) || inside(a.start + 1e-3, b) || inside(b.start + 1e-3, a);
}

// --- label layout -------------------------------------------------------------------------------------------------------

export interface Spot {
  kind: 'vertex' | 'angle' | 'side';
  index: number;
  x: number;
  y: number;
  text: string;
}

const halfWidth = (text: string): number => 3.6 * Array.from(text).length + 2;
const HALF_HEIGHT = 7;

function collides(a: Spot, b: Spot): boolean {
  return Math.abs(a.x - b.x) < halfWidth(a.text) + halfWidth(b.text) + 1 && Math.abs(a.y - b.y) < 2 * HALF_HEIGHT + 1;
}

/** Positions of every printed label, or the reasons some label could not be placed. */
export function layoutLabels(figure: PolyFigure, revealed = false): { spots: Spot[]; problems: string[] } {
  const spots: Spot[] = [];
  const problems: string[] = [];
  const segments = drawnSegments(figure).map(([a, b]) => [pointOf(figure, a), pointOf(figure, b)] as const);
  const outline = (figure.outline ?? []).map((id) => pointOf(figure, id));
  const clearOfLines = (x: number, y: number, need: number) => segments.every(([a, b]) => distanceToSegment({ x, y }, a, b) >= need);
  const room = (spot: Spot) => spot.x - halfWidth(spot.text) >= 3 && spot.x + halfWidth(spot.text) <= VIEW - 3 && spot.y >= 8 && spot.y <= VIEW - 8;
  const free = (spot: Spot) => spots.every((other) => !collides(spot, other));

  // Vertex letters sit outside the corner.
  const interior = figure.outline ? interiorAngles(figure) : {};
  figure.points.forEach((p, index) => {
    if (figure.unnamed?.includes(p.id)) return;
    const near = segments.filter(([a, b]) => a.id === p.id || b.id === p.id).map(([a, b]) => unit(sub(a.id === p.id ? b : a, p)));
    let away: { x: number; y: number };
    if (near.length === 0) away = { x: 0, y: -1 };
    else {
      const total = near.reduce((s, v) => ({ x: s.x + v.x, y: s.y + v.y }), { x: 0, y: 0 });
      away = len(total) < 1e-6 ? { x: -near[0].y, y: near[0].x } : unit({ x: -total.x, y: -total.y });
      if (interior[p.id] !== undefined && interior[p.id] > 180) away = { x: -away.x, y: -away.y };
    }
    let r = 15;
    if (near.length >= 3) {
      // A hub (several lines meet here): the letter goes in a gap between two lines, outside the arcs, in a gap no arc covers.
      const rays = near.map((v) => ((Math.atan2(-v.y, v.x) / RAD) % 360 + 360) % 360).sort((x, y) => x - y);
      const marks = shownMarks(figure, revealed).filter((mark) => mark.at === p.id);
      const covered = (angle: number) =>
        marks.some((mark) => {
          const { start, span } = arcSpan(figure, mark);
          return (((angle - start) % 360) + 360) % 360 <= span;
        });
      const gaps = rays
        .map((from, i) => {
          const to = i + 1 < rays.length ? rays[i + 1] : rays[0] + 360;
          return { middle: from + (to - from) / 2, size: to - from };
        })
        .sort((x, y) => Number(covered(x.middle)) - Number(covered(y.middle)) || y.size - x.size);
      const outside = marks.length > 0 ? Math.max(...marks.map((mark) => arcRadius(mark.level ?? 0))) + 12 : 15;
      for (const gap of gaps) {
        // A gap an arc covers needs the letter outside the arc.
        const distances = covered(gap.middle) ? [outside, outside + 8] : [15, 22, 30];
        const reach = distances.find((distance) => {
          const test = { kind: 'vertex' as const, index, x: p.x + Math.cos(gap.middle * RAD) * distance, y: p.y - Math.sin(gap.middle * RAD) * distance, text: p.id };
          return room(test) && clearOfLines(test.x, test.y, 5 + 0.2 * halfWidth(p.id));
        });
        if (reach !== undefined) {
          away = { x: Math.cos(gap.middle * RAD), y: -Math.sin(gap.middle * RAD) };
          r = reach;
          break;
        }
      }
    }
    const spot: Spot = { kind: 'vertex', index, x: p.x + away.x * r, y: p.y + away.y * r, text: p.id };
    if (!room(spot)) problems.push(`vertex ${p.id} label is outside the picture`);
    spots.push(spot);
  });

  // Angle labels sit inside their arc, as far out as needed to clear the sides.
  shownMarks(figure, revealed).forEach((mark, index) => {
    if (!mark.label || mark.right) return;
    const at = pointOf(figure, mark.at);
    const { start, span } = arcSpan(figure, mark);
    const need = 7 + 0.45 * halfWidth(mark.label);
    for (let r = arcRadius(mark.level ?? 0) + 11; r <= 96; r += 3) {
      // Along the bisector first; a line through the bisector (a diagonal) pushes the label to one side of it.
      for (const shift of [0, 14, -14, 28, -28, 40, -40]) {
        if (Math.abs(shift) > span / 2 - 9) continue;
        const middle = (start + span / 2 + shift) * RAD;
        const spot: Spot = { kind: 'angle', index, x: at.x + Math.cos(middle) * r, y: at.y - Math.sin(middle) * r, text: mark.label };
        if (!room(spot) || !clearOfLines(spot.x, spot.y, need) || !free(spot)) continue;
        if (mark.interior && outline.length > 0 && !insidePolygon(spot, outline)) continue;
        spots.push(spot);
        return;
      }
    }
    problems.push(`angle label ${mark.label} at ${mark.at} has no room`);
  });

  // Side labels sit just off the side, on whichever face is free (outside the polygon when there is one).
  (figure.sides ?? []).forEach((side, index) => {
    if (!side.label) return;
    const a = pointOf(figure, side.a);
    const b = pointOf(figure, side.b);
    const along = unit(sub(b, a));
    const normal = { x: -along.y, y: along.x };
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const faces = [normal, { x: -normal.x, y: -normal.y }].sort((p, q) => {
      const outside = (n: { x: number; y: number }) => (outline.length > 0 && insidePolygon({ x: mid.x + n.x * 4, y: mid.y + n.y * 4 }, outline) ? 1 : 0);
      return outside(p) - outside(q);
    });
    for (let r = 13; r <= 30; r += 3) {
      for (const face of faces) {
        const spot: Spot = { kind: 'side', index, x: mid.x + face.x * (r + halfWidth(side.label) * Math.abs(face.x) * 0.5), y: mid.y + face.y * r, text: side.label };
        if (room(spot) && clearOfLines(spot.x, spot.y, 6 + 0.3 * halfWidth(side.label)) && free(spot)) {
          spots.push(spot);
          return;
        }
      }
    }
    problems.push(`side label ${side.label} on ${side.a}${side.b} has no room`);
  });

  return { spots, problems };
}

// --- the checks ---------------------------------------------------------------------------------------------------------

/** Everything wrong with a figure: empty when it is a faithful, readable drawing. */
export function figureProblems(figure: PolyFigure): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const p of figure.points) {
    if (ids.has(p.id)) problems.push(`point ${p.id} twice`);
    ids.add(p.id);
    if (p.x < PAD - 1e-6 || p.x > VIEW - PAD + 1e-6 || p.y < PAD - 1e-6 || p.y > VIEW - PAD + 1e-6) problems.push(`point ${p.id} is outside the picture`);
  }
  const known = (id: string) => ids.has(id);
  if (![...(figure.outline ?? []), ...(figure.segments ?? []).flatMap((s) => [s.a, s.b]), ...(figure.sides ?? []).flatMap((s) => [s.a, s.b]), ...figure.angles.flatMap((m) => [m.at, m.from, m.to])].every(known)) {
    problems.push('a mark names a point that does not exist');
    return problems;
  }
  const outline = figure.outline ?? [];
  if (outline.length > 0) {
    if (outline.length < 3 || new Set(outline).size !== outline.length) problems.push('outline is not a polygon');
    const crosses = outlineCrosses(figure);
    if (figure.crossing ? !crosses : crosses) problems.push(figure.crossing ? 'the figure was meant to cross itself and does not' : 'outline crosses itself');
  }
  for (const [a, b] of drawnSegments(figure)) if (lengthOf(figure, a, b) < 38) problems.push(`segment ${a}${b} is too short`);
  if (outline.length > 0 && !figure.crossing) {
    const angles = interiorList(figure);
    if (angles.some((angle) => angle < 20 - EPS || angle > 340 + EPS)) problems.push('a corner is too sharp to read');
    const area = Math.abs(signedArea2(outline.map((id) => pointOf(figure, id)))) / 2;
    if (area < 1800) problems.push('the polygon is too small');
  }

  const variants = [false, ...(figure.reveal ? [true] : [])];
  for (const revealed of variants) {
    problems.push(...layoutLabels(figure, revealed).problems);
  }
  problems.push(...measureProblems(figure));
  if (!figure.notToScale) {
    for (const revealed of variants) {
      const marks = shownMarks(figure, revealed);
      marks.forEach((mark, i) => {
        const measure = markMeasure(figure, mark);
        if (Math.abs(measure - mark.value) > 1e-6) problems.push(`mark ${mark.at} states ${mark.value} but measures ${measure}`);
        if (Math.abs(mark.value - 180) < 1e-6) problems.push('a straight angle mark is ambiguous');
        if (mark.right && Math.abs(mark.value - 90) > 1e-6) problems.push('right-angle sign on a non-right angle');
        if (mark.interior) {
          const inner = interiorAngles(figure)[mark.at];
          if (inner === undefined || Math.abs(inner - mark.value) > 1e-6) problems.push(`interior mark at ${mark.at} is ${mark.value} but the polygon has ${inner}`);
        }
        marks.slice(i + 1).forEach((other) => {
          if (mark.at !== other.at || sameRays(mark, other)) return;
          if (spansOverlap(arcSpan(figure, mark), arcSpan(figure, other)) && (mark.level ?? 0) === (other.level ?? 0)) problems.push(`marks at ${mark.at} overlap on one level`);
        });
      });
      const ticked = marks.filter((mark) => mark.ticks);
      for (const mark of ticked) for (const other of ticked) if (mark.ticks === other.ticks && Math.abs(mark.value - other.value) > 1e-6) problems.push('equal tick marks on unequal angles');
    }
    const ticks = (figure.sides ?? []).filter((side) => side.ticks);
    for (const side of ticks) for (const other of ticks) if (side.ticks === other.ticks && Math.abs(lengthOf(figure, side.a, side.b) - lengthOf(figure, other.a, other.b)) > 1e-6) problems.push('equal tick marks on unequal sides');
    const stated = (figure.sides ?? []).filter((side) => side.value !== undefined);
    if (stated.length > 1) {
      const scale = lengthOf(figure, stated[0].a, stated[0].b) / stated[0].value!;
      for (const side of stated) if (Math.abs(lengthOf(figure, side.a, side.b) / side.value! - scale) > 1e-6 * Math.max(1, scale)) problems.push('stated side lengths are not in proportion');
    }
  }
  return problems;
}

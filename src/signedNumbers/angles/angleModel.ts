/**
 * G7A-08, the semantic model behind every angle diagram: one vertex, ordered
 * rays with exact directions (whole degrees), explicit opposite-ray pairs
 * (a straight line through the vertex), and arcs that name a sector by its two
 * bounding rays together with its exact measure. The SVG is drawn from this
 * model, so what is drawn and what is graded come from the same numbers, and
 * the tests re-measure the drawing to prove it.
 *
 * Angles here are undirected and never reflex: an arc between two rays is the
 * smaller sector, and a straight angle (180) names the side it goes through.
 */

export interface AngleRay {
  /** The letter of the point at the end of the ray ("A"). */
  id: string;
  /** Direction in degrees, counter-clockwise from "right", in [0, 360). */
  deg: number;
}

export type AngleTone = 'main' | 'accent' | 'alt' | 'warn';

export interface AngleArc {
  from: string;
  to: string;
  /** The true measure, in degrees. Checked against the drawing unless the figure is marked not to scale. */
  value: number;
  /** What is printed on the arc: "35°", "x", "?", "α". Absent: an arc with no text. */
  label?: string;
  /** Equal-angle marks (1 to 3). Arcs with the same marks must have the same value. */
  ticks?: 1 | 2 | 3;
  /** A right-angle square instead of an arc. Only legal when the value is exactly 90. */
  right?: boolean;
  /** Arcs whose sectors overlap must use different levels (the radius grows with the level). */
  level?: number;
  tone?: AngleTone;
  /** Tint the sector. */
  fill?: boolean;
  /** Where the text sits, as a distance from the vertex (long expressions need to be pushed out of each other's way). */
  labelRadius?: number;
  /** For a straight angle: a ray on the side the arc goes round. */
  through?: string;
}

export interface AngleFigure {
  vertex: string;
  rays: AngleRay[];
  /** Pairs of rays that are opposite rays, so together they are a line through the vertex. */
  opposite?: [string, string][];
  arcs: AngleArc[];
  /** Drawn only after the student has answered: the sector that was asked for. */
  reveal?: AngleArc[];
  /** The sector the question asks about (used to re-measure the drawing in tests). */
  ask?: { from: string; to: string };
  /** Draw the two coordinate axes through the vertex (the figure is read on a plane). */
  axes?: boolean;
  /** Shown as "not to scale": the picture must not be used to decide anything. */
  notToScale?: boolean;
  /** Short screen-reader description key suffix. */
  summary?: string;
}

/** The arcs on show: a revealed arc replaces the given arc between the same two rays (a "?" turns into the answer). */
export function shownArcs(figure: AngleFigure, revealed: boolean): AngleArc[] {
  if (!revealed || !figure.reveal) return figure.arcs;
  const same = (a: AngleArc, b: AngleArc) => (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from);
  return [...figure.arcs.filter((arc) => !figure.reveal!.some((r) => same(arc, r))), ...figure.reveal];
}

export const norm360 = (degrees: number): number => ((degrees % 360) + 360) % 360;

/** The undirected angle between two directions, in [0, 180]. */
export function between(a: number, b: number): number {
  const d = norm360(a - b);
  return d > 180 ? 360 - d : d;
}

export const rayOf = (figure: AngleFigure, id: string): AngleRay => {
  const ray = figure.rays.find((candidate) => candidate.id === id);
  if (!ray) throw new Error(`unknown ray ${id}`);
  return ray;
};

/** The measure of the sector between two rays, re-measured from the drawing directions. */
export const measure = (figure: AngleFigure, from: string, to: string): number => between(rayOf(figure, from).deg, rayOf(figure, to).deg);

export const areOpposite = (figure: AngleFigure, a: string, b: string): boolean =>
  (figure.opposite ?? []).some(([p, q]) => (p === a && q === b) || (p === b && q === a));

/** Turns the whole figure (and optionally mirrors it): the geometry is the same, the picture is not. */
export function transformFigure(figure: AngleFigure, rotation: number, mirror: boolean): AngleFigure {
  return { ...figure, rays: figure.rays.map((ray) => ({ ...ray, deg: norm360((mirror ? -ray.deg : ray.deg) + rotation) })) };
}

// --- drawing geometry (shared by the component and the tests) -----------------------------------

export const VIEW = 300;
export const CENTER = VIEW / 2;
export const RAY_LENGTH = 110;
export const LABEL_RING = 126;
export const arcRadius = (level: number | undefined): number => 24 + 12 * (level ?? 0);

export const point = (degrees: number, radius: number): { x: number; y: number } => ({
  x: Math.cos((degrees * Math.PI) / 180) * radius,
  y: -Math.sin((degrees * Math.PI) / 180) * radius,
});

/** The direction that runs through the middle of an arc's sector. */
export function arcMiddle(figure: AngleFigure, arc: AngleArc): number {
  const a = rayOf(figure, arc.from).deg;
  const b = rayOf(figure, arc.to).deg;
  if (arc.value >= 180 - 1e-9) {
    const through = arc.through ? rayOf(figure, arc.through).deg : a + 90;
    const counter = norm360(through - a) < 180;
    return norm360(a + (counter ? 90 : -90));
  }
  const d = ((b - a + 540) % 360) - 180;
  return norm360(a + d / 2);
}

export interface LabelSpot {
  arc: AngleArc;
  x: number;
  y: number;
  text: string;
}

/** Where each arc's text sits (relative to the vertex): outside its arc, pushed out until a thin sector has room. */
export function labelSpots(figure: AngleFigure, arcs: AngleArc[] = figure.arcs): LabelSpot[] {
  return arcs
    .filter((arc) => arc.label)
    .map((arc) => {
      const half = Math.max(arc.value, 1) / 2;
      const room = arc.value >= 180 ? 0 : 15 / Math.sin((half * Math.PI) / 180);
      const radius = arc.labelRadius ?? Math.min(Math.max(arcRadius(arc.level) + 13, room), 94);
      const at = point(arcMiddle(figure, arc), radius);
      return { arc, x: at.x, y: at.y, text: arc.label! };
    });
}

/** Where the vertex letter goes: the direction farthest from every ray. */
export function vertexLabelDirection(figure: AngleFigure): number {
  let best = 0;
  let bestGap = -1;
  for (let candidate = 0; candidate < 360; candidate += 15) {
    const gap = Math.min(...figure.rays.map((ray) => between(candidate, ray.deg)));
    if (gap > bestGap) {
      bestGap = gap;
      best = candidate;
    }
  }
  return best;
}

// --- soundness ---------------------------------------------------------------------------------------------------

const EPS = 1e-6;

/** Everything wrong with a figure, in words for a developer; empty when it is a faithful, readable drawing. */
export function figureProblems(figure: AngleFigure, minSeparation = 12): string[] {
  const problems: string[] = [];
  const ids = figure.rays.map((ray) => ray.id);
  if (new Set(ids).size !== ids.length) problems.push('duplicate ray letters');
  if (ids.includes(figure.vertex)) problems.push('a ray is named like the vertex');
  for (const ray of figure.rays) if (!Number.isFinite(ray.deg) || ray.deg < 0 || ray.deg >= 360) problems.push(`ray ${ray.id} direction out of range`);

  const opposite = figure.opposite ?? [];
  for (const [a, b] of opposite) {
    if (!ids.includes(a) || !ids.includes(b)) problems.push(`opposite pair ${a}${b} names a missing ray`);
    else if (Math.abs(measure(figure, a, b) - 180) > EPS) problems.push(`rays ${a} and ${b} are said to be opposite but are not`);
  }
  for (let i = 0; i < figure.rays.length; i += 1) {
    for (let j = i + 1; j < figure.rays.length; j += 1) {
      const a = figure.rays[i];
      const b = figure.rays[j];
      const gap = between(a.deg, b.deg);
      const straight = Math.abs(gap - 180) < EPS;
      if (straight && !areOpposite(figure, a.id, b.id)) problems.push(`rays ${a.id} and ${b.id} form a straight line that the model does not state`);
      if (!straight && gap < minSeparation) problems.push(`rays ${a.id} and ${b.id} are only ${gap.toFixed(1)} degrees apart (too close to read)`);
    }
  }

  const levelSectors = new Map<number, AngleArc[]>();
  const sameEnds = (a: AngleArc, b: AngleArc) => (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from);
  const asked = figure.reveal ?? [];
  for (const arc of [...figure.arcs, ...asked]) {
    if (!ids.includes(arc.from) || !ids.includes(arc.to)) {
      problems.push(`arc ${arc.from}${arc.to} names a missing ray`);
      continue;
    }
    if (arc.value > 180 + EPS || arc.value <= 0) problems.push(`arc ${arc.from}${arc.to} has an unsupported measure ${arc.value}`);
    if (arc.right && arc.value !== 90) problems.push(`a right-angle mark on a ${arc.value} degree angle`);
    if (arc.value === 180 && arc.through && !ids.includes(arc.through)) problems.push('a straight arc goes through a missing ray');
    if (!figure.notToScale && Math.abs(measure(figure, arc.from, arc.to) - arc.value) > EPS) {
      problems.push(`arc ${arc.from}${arc.to} says ${arc.value} but the drawing measures ${measure(figure, arc.from, arc.to)}`);
    }
    // A given arc that is replaced on reveal shares its place with the revealed one.
    if (figure.arcs.includes(arc) && asked.some((r) => sameEnds(r, arc))) continue;
    const list = levelSectors.get(arc.level ?? 0) ?? [];
    levelSectors.set(arc.level ?? 0, [...list, arc]);
  }
  // Equal marks must mean equal measures.
  for (const tick of [1, 2, 3]) {
    const group = figure.arcs.filter((arc) => arc.ticks === tick);
    if (group.length > 0 && new Set(group.map((arc) => arc.value)).size > 1) problems.push(`arcs marked ${tick} are not all equal`);
  }
  // Two arcs on the same level may not cover the same part of the circle.
  for (const [level, arcs] of levelSectors) {
    for (let i = 0; i < arcs.length; i += 1) {
      for (let j = i + 1; j < arcs.length; j += 1) {
        if (sectorsOverlap(figure, arcs[i], arcs[j])) problems.push(`two arcs on level ${level} overlap`);
      }
    }
  }
  // Text must not collide with other text.
  for (const shown of [shownArcs(figure, false), shownArcs(figure, true)]) {
    const spots = labelSpots(figure, shown);
    for (let i = 0; i < spots.length; i += 1) {
      for (let j = i + 1; j < spots.length; j += 1) {
        const wide = (spots[i].text.length + spots[j].text.length) * 3.4 + 4;
        if (Math.abs(spots[i].x - spots[j].x) < wide && Math.abs(spots[i].y - spots[j].y) < 14) problems.push(`labels "${spots[i].text}" and "${spots[j].text}" collide`);
      }
    }
  }
  if (figure.ask) {
    if (!ids.includes(figure.ask.from) || !ids.includes(figure.ask.to)) problems.push('the asked sector names a missing ray');
  }
  return problems;
}

/** Do two arcs share an angular interval (more than a boundary)? Straight arcs are tested by their half-plane. */
function sectorsOverlap(figure: AngleFigure, one: AngleArc, two: AngleArc): boolean {
  const interval = (arc: AngleArc): [number, number] => {
    const middle = arcMiddle(figure, arc);
    return [middle - arc.value / 2, middle + arc.value / 2];
  };
  const [a1, a2] = interval(one);
  const [b1, b2] = interval(two);
  for (const shift of [-360, 0, 360]) {
    const low = Math.max(a1, b1 + shift);
    const high = Math.min(a2, b2 + shift);
    if (high - low > 1e-6) return true;
  }
  return false;
}

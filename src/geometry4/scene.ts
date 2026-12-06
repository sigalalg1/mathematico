import type { Pt } from './math';

/** How a drawn object is emphasised. Colour is never the only cue: tones also change stroke style/shape in the renderer. */
export type Tone = 'selected' | 'correct' | 'wrong' | 'missing' | 'hint' | 'accent';

export interface ScenePoint extends Pt {
  id: string;
  /** Capital letter shown beside the point. */
  label?: string;
  /** Draw the dot (default true). Set false for pure label anchors. */
  dot?: boolean;
  /** Which side of the point the label sits on, in degrees (0 = right, 90 = down on screen). Default: away from the figure's centre. */
  labelAngle?: number;
}

export interface SceneSegment {
  id: string;
  a: string;
  b: string;
  /** Equal-length tick marks (1–3). Segments sharing a count are drawn as equal. */
  ticks?: 1 | 2 | 3;
  /** Parallel arrowheads (1–2) on the middle of the segment. */
  parallelMarks?: 1 | 2;
  dashed?: boolean;
  /** Draw arrowheads at both ends (a segment extended; use SceneLine for a true line). */
  arrows?: boolean;
  /** Text drawn beside the middle of the segment, e.g. a length. Rendered LTR. */
  label?: string;
}

/** An infinite line through two points: arrowheads at both ends of the stage. */
export interface SceneLine {
  id: string;
  a: string;
  b: string;
  label?: string;
}

/** A ray from `from` through `through`, with an arrowhead at the stage edge. */
export interface SceneRay {
  id: string;
  from: string;
  through: string;
}

export interface ScenePolygon {
  id: string;
  /** Point ids in order. */
  vertices: string[];
  /** Tint the interior (area demos). */
  fill?: boolean;
  /** Draw as an open path (a non-polygon): the last vertex is not joined to the first. */
  open?: boolean;
}

export interface SceneAngle {
  id: string;
  vertex: string;
  /** Arm endpoints (point ids). */
  a: string;
  b: string;
  /** A square right-angle marker, or a plain arc. */
  marker: 'right' | 'arc';
  label?: string;
}

/** A curved figure, used for non-examples (a circle is not a polygon). */
export interface SceneCircle {
  id: string;
  cx: number;
  cy: number;
  r: number;
}

/** Everything needed to draw a figure. All coordinates are in the 320×320 stage. */
export interface GeoScene {
  points: ScenePoint[];
  segments?: SceneSegment[];
  lines?: SceneLine[];
  rays?: SceneRay[];
  polygons?: ScenePolygon[];
  angles?: SceneAngle[];
  circles?: SceneCircle[];
  /** Faint dotted grid (construction tasks). */
  grid?: { cols: number; rows: number; spacing: number; originX: number; originY: number };
}

export type SelectTarget = 'point' | 'segment' | 'line' | 'polygon' | 'angle';

/** A reusable helper: look up a point by id, throwing when the scene is inconsistent. */
export function pointOf(scene: GeoScene, id: string): ScenePoint {
  const found = scene.points.find((p) => p.id === id);
  if (!found) throw new Error(`scene: unknown point ${id}`);
  return found;
}

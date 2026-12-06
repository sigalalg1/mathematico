import { createSeededRandom } from '../../../../utils/seededRandom';
import type { ScenePoint } from '../../../../geometry4/scene';
import { concavePolygon, makePolygon, type Poly, type Random } from '../../../../geometry4/units/diagonals/geometry';

export type PresetId = 'quad' | 'pentagon' | 'hexagon' | 'irregular' | 'turned' | 'dent' | 'kite' | 'triangle' | 'midside' | 'regular3' | 'regular4' | 'regular5' | 'regular6' | 'regular7';

export interface Preset {
  poly: Poly;
  /** A point on a side that is not a vertex (drawn as a plain dot, no letter). */
  extra: ScenePoint[];
}

const make = (seed: number, build: (random: Random) => Poly): Poly => build(createSeededRandom(seed));

/** Fixed, deterministic figures for the lesson (same picture every visit, always a valid polygon). */
export function buildPreset(id: PresetId): Preset {
  switch (id) {
    case 'quad':
      return { poly: make(3, (r) => makePolygon(r, { n: 4, shape: 'irregular' })), extra: [] };
    case 'pentagon':
      return { poly: make(5, (r) => makePolygon(r, { n: 5, shape: 'regular' })), extra: [] };
    case 'hexagon':
      return { poly: make(6, (r) => makePolygon(r, { n: 6, shape: 'irregular' })), extra: [] };
    case 'irregular':
      return { poly: make(9, (r) => makePolygon(r, { n: 5, shape: 'irregular' })), extra: [] };
    case 'turned':
      return { poly: make(12, (r) => makePolygon(r, { n: 6, shape: 'irregular', rotation: 38 })), extra: [] };
    case 'dent':
      return { poly: make(4, (r) => concavePolygon(r, [5])), extra: [] };
    case 'kite':
      return { poly: make(2, (r) => makePolygon(r, { n: 4, shape: 'symmetric', rotation: 0 })), extra: [] };
    case 'triangle':
      return { poly: make(8, (r) => makePolygon(r, { n: 3, shape: 'irregular' })), extra: [] };
    case 'midside': {
      const poly = make(7, (r) => makePolygon(r, { n: 5, shape: 'regular' }));
      const a = poly.pts[0];
      const b = poly.pts[1];
      return { poly, extra: [{ id: 'x', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }] };
    }
    default: {
      const n = Number(id.replace('regular', ''));
      return { poly: make(20 + n, (r) => makePolygon(r, { n, shape: 'regular', rotation: 0 })), extra: [] };
    }
  }
}

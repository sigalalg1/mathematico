import { fitToStage, type Pt } from '../../../../geometry4/math';
import type { GeoScene } from '../../../../geometry4/scene';
import { angleFig, figureScene, lineFig, makeFigure, segmentFig, twoLinesFig } from '../../../../geometry4/units/concepts/scenes';
import { fenceFig, shadedFig, triangleFig } from '../../../../geometry4/units/concepts/shapes';
import { placeLabels, polygonSegments } from '../../../../geometry4/units/concepts/helpers';
import { createSeededRandom } from '../../../../utils/seededRandom';

/** Drawings of what a concept is NOT. Fixed seeds: a lesson shows the same picture every time. */
const rng = (seed: number) => createSeededRandom(seed);

const quad = (): { pts: Pt[]; names: string[] } => ({
  pts: fitToStage([{ x: 0, y: 0 }, { x: 6, y: 1 }, { x: 5, y: 5 }, { x: -1, y: 4 }], { rotation: 14, margin: 56 }),
  names: ['A', 'B', 'C', 'D'],
});

export function nonExampleScene(id: string): GeoScene | null {
  switch (id) {
    case 'point':
      return { points: [{ id: 'blob', x: 160, y: 160, dot: false }], circles: [{ id: 'big', cx: 160, cy: 160, r: 36 }] };
    case 'line':
      return segmentFig(rng(3), ['A', 'B']);
    case 'segment':
      return lineFig(rng(8));
    case 'ray':
      return segmentFig(rng(5), ['A', 'B']);
    case 'vertex': {
      const { pts, names } = quad();
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const base = polygonSegments(pts, names);
      base.points.push({ id: 'M', ...mid, label: 'M' });
      return placeLabels(base);
    }
    case 'side': {
      const { pts, names } = quad();
      const base = polygonSegments(pts, names);
      base.segments!.push({ id: 'A-C', a: 'A', b: 'C', dashed: true });
      return placeLabels(base);
    }
    case 'angle':
      return placeLabels({
        points: [
          { id: 'P', x: 60, y: 210, label: 'P' },
          { id: 'Q', x: 140, y: 150, label: 'Q' },
          { id: 'R', x: 190, y: 200, label: 'R' },
          { id: 'S', x: 260, y: 120, label: 'S' },
        ],
        segments: [{ id: 'P-Q', a: 'P', b: 'Q' }, { id: 'R-S', a: 'R', b: 'S' }],
      });
    case 'rightAngle':
      return angleFig(rng(2), 55, { rotation: 20 });
    case 'acuteAngle':
      return angleFig(rng(4), 132, { rotation: 200 });
    case 'obtuseAngle':
      return angleFig(rng(6), 90, { rotation: 300, marker: 'right' });
    case 'parallel':
      return twoLinesFig(rng(12), 'intersecting', { direction: 20 }).scene;
    case 'perpendicular':
      return twoLinesFig(rng(13), 'intersecting', { direction: 70 }).scene;
    case 'intersecting':
      return twoLinesFig(rng(14), 'parallel', { direction: 160 }).scene;
    case 'polygon':
      return figureScene(makeFigure(rng(15), 'open', { n: 5 }));
    case 'diagonal': {
      const { pts, names } = quad();
      const base = polygonSegments(pts, names);
      const m = { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 };
      base.points.push({ id: 'M', ...m, label: 'M' });
      base.segments!.push({ id: 'D-M', a: 'D', b: 'M', dashed: true });
      return placeLabels(base);
    }
    case 'perimeter':
      return shadedFig(rng(21));
    case 'area':
      return fenceFig(rng(22));
    case 'polygonNames':
      return figureScene(makeFigure(rng(23), 'circle'));
    case 'triangleNames':
      return triangleFig(rng(24), 'isosceles', 'sides').scene;
    default:
      return null;
  }
}


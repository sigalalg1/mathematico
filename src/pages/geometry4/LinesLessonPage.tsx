import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { ExtendDemo, ParallelDistanceDemo, ParallelRotateDemo, PerpendicularDemo, PolygonSidesDemo, StaticFigure } from '../../components/geometry4/units/lines/LinesDemos';
import type { GeoScene } from '../../geometry4/scene';

const L = 'geometry4.lines.lesson';

/** One infinite line and one segment with two ends. */
const LINE_AND_SEGMENT: GeoScene = {
  points: [
    { id: 'l0', x: 40, y: 90, dot: false },
    { id: 'l1', x: 280, y: 130, dot: false },
    { id: 's0', x: 80, y: 230, label: 'A' },
    { id: 's1', x: 240, y: 230, label: 'B' },
  ],
  lines: [{ id: 'line', a: 'l0', b: 'l1' }],
  segments: [{ id: 'seg', a: 's0', b: 's1' }],
};

/** Two lines that cross: they share exactly one point. */
const CROSSING: GeoScene = {
  points: [
    { id: 'a0', x: 50, y: 80, dot: false },
    { id: 'a1', x: 270, y: 240, dot: false },
    { id: 'b0', x: 60, y: 250, dot: false },
    { id: 'b1', x: 260, y: 70, dot: false },
    { id: 'x', x: 160, y: 160 },
  ],
  lines: [
    { id: 'la', a: 'a0', b: 'a1' },
    { id: 'lb', a: 'b0', b: 'b1' },
  ],
};

/** Two parallel lines, marked with matching arrowheads. */
const PARALLEL: GeoScene = {
  points: [
    { id: 'p0', x: 60, y: 120, dot: true },
    { id: 'p1', x: 240, y: 90, dot: true },
    { id: 'q0', x: 80, y: 230, dot: true },
    { id: 'q1', x: 260, y: 200, dot: true },
  ],
  segments: [
    { id: 'top', a: 'p0', b: 'p1', parallelMarks: 1 },
    { id: 'bottom', a: 'q0', b: 'q1', parallelMarks: 1 },
  ],
};

const STEPS: LessonStep[] = [
  { id: 'lines', titleKey: `${L}.lines.title`, bodyKey: `${L}.lines.body`, demo: <StaticFigure scene={LINE_AND_SEGMENT} labelKey={`${L}.lines.figure`} /> },
  { id: 'crossing', titleKey: `${L}.crossing.title`, bodyKey: `${L}.crossing.body`, demo: <StaticFigure scene={CROSSING} labelKey={`${L}.crossing.figure`} /> },
  { id: 'parallel', titleKey: `${L}.parallel.title`, bodyKey: `${L}.parallel.body`, demo: <StaticFigure scene={PARALLEL} labelKey={`${L}.parallel.figure`} /> },
  { id: 'rotate', titleKey: `${L}.rotate.title`, bodyKey: `${L}.rotate.body`, demo: <ParallelRotateDemo /> },
  { id: 'distance', titleKey: `${L}.distance.title`, bodyKey: `${L}.distance.body`, demo: <ParallelDistanceDemo /> },
  { id: 'perpendicular', titleKey: `${L}.perpendicular.title`, bodyKey: `${L}.perpendicular.body`, demo: <PerpendicularDemo /> },
  { id: 'extend', titleKey: `${L}.extend.title`, bodyKey: `${L}.extend.body`, demo: <ExtendDemo /> },
  { id: 'polygons', titleKey: `${L}.polygons.title`, bodyKey: `${L}.polygons.body`, demo: <PolygonSidesDemo /> },
  { id: 'summary', titleKey: `${L}.summary.title`, bodyKey: `${L}.summary.body` },
];

/** Guided lesson: lines, parallel, perpendicular, supporting lines, and parallel/perpendicular sides of polygons. */
export function LinesLessonPage() {
  return (
    <Geo4LessonShell unit="lines">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

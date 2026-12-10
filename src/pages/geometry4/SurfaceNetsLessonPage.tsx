import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { CoverFillDemo, CubeDemo, OppositePairsDemo, SixRectanglesDemo, SurfaceWorkshopDemo } from '../../components/geometry4/units/surface/SurfaceDemos';
import { BoxNetDemo, ColorDemo, CompleteDemo, ElevenNetsDemo, FoldPredictDemo } from '../../components/geometry4/units/surface/NetDemos';

const key = (unit: string, id: string, part: 'title' | 'body') => `geometry4.${unit}.lesson.${id}.${part}`;

const SURFACE_STEPS: LessonStep[] = [
  { id: 'workshop', titleKey: key('surfaceArea', 'workshop', 'title'), bodyKey: key('surfaceArea', 'workshop', 'body'), demo: <SurfaceWorkshopDemo /> },
  { id: 'six', titleKey: key('surfaceArea', 'six', 'title'), bodyKey: key('surfaceArea', 'six', 'body'), demo: <SixRectanglesDemo /> },
  { id: 'pairs', titleKey: key('surfaceArea', 'pairs', 'title'), bodyKey: key('surfaceArea', 'pairs', 'body'), demo: <OppositePairsDemo /> },
  { id: 'cube', titleKey: key('surfaceArea', 'cube', 'title'), bodyKey: key('surfaceArea', 'cube', 'body'), demo: <CubeDemo /> },
  { id: 'contrast', titleKey: key('surfaceArea', 'contrast', 'title'), bodyKey: key('surfaceArea', 'contrast', 'body'), demo: <CoverFillDemo /> },
];

const NET_STEPS: LessonStep[] = [
  { id: 'predict', titleKey: key('nets', 'predict', 'title'), bodyKey: key('nets', 'predict', 'body'), demo: <FoldPredictDemo /> },
  { id: 'eleven', titleKey: key('nets', 'eleven', 'title'), bodyKey: key('nets', 'eleven', 'body'), demo: <ElevenNetsDemo /> },
  { id: 'colors', titleKey: key('nets', 'colors', 'title'), bodyKey: key('nets', 'colors', 'body'), demo: <ColorDemo /> },
  { id: 'box', titleKey: key('nets', 'box', 'title'), bodyKey: key('nets', 'box', 'body'), demo: <BoxNetDemo /> },
  { id: 'complete', titleKey: key('nets', 'complete', 'title'), bodyKey: key('nets', 'complete', 'body'), demo: <CompleteDemo /> },
];

/** Guided lesson: predict and count the unit squares of each face, six rectangles, pairs of opposite faces, the cube, covering and filling. */
export function SurfaceAreaLessonPage() {
  return (
    <Geo4LessonShell unit="surfaceArea">
      <StepLesson steps={SURFACE_STEPS} />
    </Geo4LessonShell>
  );
}

/** Guided lesson: predict then fold, the eleven cube nets, coloured cubes, nets of a box on a grid, completing a net. */
export function NetsLessonPage() {
  return (
    <Geo4LessonShell unit="nets">
      <StepLesson steps={NET_STEPS} />
    </Geo4LessonShell>
  );
}

import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { AllFourDemo, EdgesDemo, ExploreDemo, PairsDemo, PanelsDemo, StackDemo, WorkshopDemo } from '../../components/geometry4/units/cuboids/CuboidDemos';

const key = (unit: string, id: string, part: 'title' | 'body') => `geometry4.${unit}.lesson.${id}.${part}`;

const CUBOID_STEPS: LessonStep[] = [
  { id: 'explore', titleKey: key('cuboids', 'explore', 'title'), bodyKey: key('cuboids', 'explore', 'body'), demo: <ExploreDemo /> },
  { id: 'workshop', titleKey: key('cuboids', 'workshop', 'title'), bodyKey: key('cuboids', 'workshop', 'body'), demo: <WorkshopDemo /> },
  { id: 'panels', titleKey: key('cuboids', 'panels', 'title'), bodyKey: key('cuboids', 'panels', 'body'), demo: <PanelsDemo /> },
  { id: 'edges', titleKey: key('cuboids', 'edges', 'title'), bodyKey: key('cuboids', 'edges', 'body'), demo: <EdgesDemo /> },
  { id: 'stack', titleKey: key('cuboids', 'stack', 'title'), bodyKey: key('cuboids', 'stack', 'body'), demo: <StackDemo /> },
];

const DIAGONAL_STEPS: LessonStep[] = [
  { id: 'pairs', titleKey: key('cuboidDiagonals', 'pairs', 'title'), bodyKey: key('cuboidDiagonals', 'pairs', 'body'), demo: <PairsDemo /> },
  { id: 'four', titleKey: key('cuboidDiagonals', 'four', 'title'), bodyKey: key('cuboidDiagonals', 'four', 'body'), demo: <AllFourDemo /> },
  { id: 'remember', titleKey: key('cuboidDiagonals', 'remember', 'title'), bodyKey: key('cuboidDiagonals', 'remember', 'body') },
];

/** Guided lesson: look at a box from every side, build one, the six panels, equal and parallel edges, stacking. */
export function CuboidsLessonPage() {
  return (
    <Geo4LessonShell unit="cuboids">
      <StepLesson steps={CUBOID_STEPS} />
    </Geo4LessonShell>
  );
}

/** One short lesson on diagonals, inside the cuboid topic: edge, face diagonal or body diagonal. */
export function CuboidDiagonalsLessonPage() {
  return (
    <Geo4LessonShell unit="cuboidDiagonals">
      <StepLesson steps={DIAGONAL_STEPS} />
    </Geo4LessonShell>
  );
}

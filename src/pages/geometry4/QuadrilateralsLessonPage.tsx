import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { ComposeDemo, FamilyExplorer, PreciseCheck, SidesDemo, TrianglesLink } from '../../components/geometry4/units/quadrilaterals/QuadDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.quadrilaterals.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'parts', titleKey: key('parts', 'title'), bodyKey: key('parts', 'body'), demo: <SidesDemo /> },
  { id: 'explore', titleKey: key('explore', 'title'), bodyKey: key('explore', 'body'), demo: <FamilyExplorer start="rectangle" /> },
  { id: 'family', titleKey: key('family', 'title'), bodyKey: key('family', 'body'), demo: <FamilyExplorer start="square" /> },
  { id: 'trapezoid', titleKey: key('trapezoid', 'title'), bodyKey: key('trapezoid', 'body'), demo: <FamilyExplorer start="trapezoid" /> },
  { id: 'precise', titleKey: key('precise', 'title'), bodyKey: key('precise', 'body'), demo: <PreciseCheck /> },
  { id: 'compose', titleKey: key('compose', 'title'), bodyKey: key('compose', 'body'), demo: <ComposeDemo /> },
  { id: 'triangles', titleKey: key('triangles', 'title'), bodyKey: key('triangles', 'body'), demo: <TrianglesLink /> },
];

/** Guided lesson: parts of a quadrilateral, the families and their inclusion, the trapezoid rule, exact right angles, shapes from triangles. */
export function QuadrilateralsLessonPage() {
  return (
    <Geo4LessonShell unit="quadrilaterals">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

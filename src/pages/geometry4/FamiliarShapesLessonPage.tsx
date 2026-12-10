import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { CircleDemo, ClaimsDemo, DiagonalDemo, InferDemo, ShapeTable } from '../../components/geometry4/units/symmetry/SymDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.familiarShapes.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'table', titleKey: key('table', 'title'), bodyKey: key('table', 'body'), demo: <ShapeTable /> },
  { id: 'diagonal', titleKey: key('diagonal', 'title'), bodyKey: key('diagonal', 'body'), demo: <DiagonalDemo /> },
  { id: 'circle', titleKey: key('circle', 'title'), bodyKey: key('circle', 'body'), demo: <CircleDemo /> },
  { id: 'claims', titleKey: key('claims', 'title'), bodyKey: key('claims', 'body'), demo: <ClaimsDemo /> },
  { id: 'infer', titleKey: key('infer', 'title'), bodyKey: key('infer', 'body'), demo: <InferDemo /> },
];

export function FamiliarShapesLessonPage() {
  return (
    <Geo4LessonShell unit="familiarShapes">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

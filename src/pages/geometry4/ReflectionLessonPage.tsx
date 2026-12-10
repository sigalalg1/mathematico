import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { AxesDemo, DiagonalDemo, FoldCutDemo, FoldDemo, PaintDemo } from '../../components/geometry4/units/symmetry/SymDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.reflection.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'fold', titleKey: key('fold', 'title'), bodyKey: key('fold', 'body'), demo: <FoldDemo /> },
  { id: 'axes', titleKey: key('axes', 'title'), bodyKey: key('axes', 'body'), demo: <AxesDemo /> },
  { id: 'diagonal', titleKey: key('diagonal', 'title'), bodyKey: key('diagonal', 'body'), demo: <DiagonalDemo /> },
  { id: 'paint', titleKey: key('paint', 'title'), bodyKey: key('paint', 'body'), demo: <PaintDemo modes={['v', 'h', 'vh', 'diagonals']} /> },
  { id: 'foldcut', titleKey: key('foldcut', 'title'), bodyKey: key('foldcut', 'body'), demo: <FoldCutDemo /> },
];

export function ReflectionLessonPage() {
  return (
    <Geo4LessonShell unit="reflection">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

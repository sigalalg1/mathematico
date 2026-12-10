import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { ClassifyDemo, IdealDemo, OrderDemo, PaintDemo, TriPaintDemo, TurnDemo } from '../../components/geometry4/units/symmetry/SymDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.rotation.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'turn', titleKey: key('turn', 'title'), bodyKey: key('turn', 'body'), demo: <TurnDemo /> },
  { id: 'order', titleKey: key('order', 'title'), bodyKey: key('order', 'body'), demo: <OrderDemo /> },
  { id: 'classify', titleKey: key('classify', 'title'), bodyKey: key('classify', 'body'), demo: <ClassifyDemo /> },
  { id: 'paint', titleKey: key('paint', 'title'), bodyKey: key('paint', 'body'), demo: <PaintDemo modes={['turn2', 'turn4']} /> },
  { id: 'tri', titleKey: key('tri', 'title'), bodyKey: key('tri', 'body'), demo: <TriPaintDemo /> },
  { id: 'mandala', titleKey: key('mandala', 'title'), bodyKey: key('mandala', 'body'), demo: <PaintDemo modes={['mandala']} initial="mandala" /> },
  { id: 'ideal', titleKey: key('ideal', 'title'), bodyKey: key('ideal', 'body'), demo: <IdealDemo /> },
];

export function RotationLessonPage() {
  return (
    <Geo4LessonShell unit="rotation">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { AngleKindsDemo, BasicsDemo, BothDemo, LegsBaseDemo, MatrixDemo, RotateDemo, SideCompareDemo, SideKindsDemo, VertexDemo } from '../../components/geometry4/units/triangles/TriangleDemos';

const step = (id: string, demo: LessonStep['demo']): LessonStep => ({
  id,
  titleKey: `geometry4.triangles.lesson.steps.${id}.title`,
  bodyKey: `geometry4.triangles.lesson.steps.${id}.body`,
  demo,
});

const STEPS: LessonStep[] = [
  step('what', <BasicsDemo />),
  step('turn', <RotateDemo />),
  step('compare', <SideCompareDemo />),
  step('kinds', <SideKindsDemo />),
  step('legs', <LegsBaseDemo />),
  step('inclusive', <SideKindsDemo checklist />),
  step('angles', <AngleKindsDemo />),
  step('move', <VertexDemo />),
  step('both', <BothDemo />),
  step('table', <MatrixDemo />),
];

/** Learn and understand: triangles by sides and by angles, with interactive demonstrations. */
export function TrianglesLessonPage() {
  return (
    <Geo4LessonShell unit="triangles">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

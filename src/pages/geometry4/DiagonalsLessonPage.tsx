import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { DiagonalExplorer } from '../../components/geometry4/units/diagonals/DiagonalExplorer';
import { DiscoveryDemo } from '../../components/geometry4/units/diagonals/DiscoveryDemo';
import { VertexCompare } from '../../components/geometry4/units/diagonals/VertexCompare';
import { RotationDemo } from '../../components/geometry4/units/diagonals/RotationDemo';
import type { PresetId } from '../../components/geometry4/units/diagonals/demoShapes';

const step = (id: string, demo: LessonStep['demo']): LessonStep => ({
  id,
  titleKey: `geometry4.diagonals.lesson.steps.${id}.title`,
  bodyKey: `geometry4.diagonals.lesson.steps.${id}.body`,
  demo,
});

const SHAPES: PresetId[] = ['quad', 'pentagon', 'hexagon', 'irregular', 'turned'];

/** Explorer with a picker for the kind of polygon (quadrilateral, pentagon, hexagon, irregular, turned). */
function ShapeExplorer() {
  const { t } = useTranslation();
  const [shape, setShape] = useState<PresetId>('quad');
  return (
    <div className="diag-explorer">
      <div className="diag-choices" role="group" aria-label={t('geometry4.diagonals.lesson.shapes.pick')}>
        {SHAPES.map((id) => (
          <button key={id} type="button" className={`geo4-secondary${id === shape ? ' is-current' : ''}`} aria-pressed={id === shape} data-testid={`diag-shape-${id}`} onClick={() => setShape(id)}>
            {t(`geometry4.diagonals.lesson.shapes.${id}`)}
          </button>
        ))}
      </div>
      <DiagonalExplorer preset={shape} />
    </div>
  );
}

const STEPS: LessonStep[] = [
  step('define', <DiagonalExplorer preset="quad" />),
  step('shapes', <ShapeExplorer />),
  step('midside', <DiagonalExplorer preset="midside" />),
  step('flat', <DiagonalExplorer preset="kite" />),
  step('dent', <DiagonalExplorer preset="dent" showAll />),
  step('several', <DiagonalExplorer preset="hexagon" showFromFirst />),
  step('rotate', <RotationDemo />),
  step('triangle', <DiagonalExplorer preset="triangle" />),
  step('count', <DiscoveryDemo />),
  {
    id: 'vertices',
    titleKey: 'g4g01.lesson.vc.title',
    bodyKey: 'g4g01.lesson.vc.body',
    demo: <VertexCompare />,
  },
];

/** Unit 5 lesson: pick two vertices and see what the segment is; discover how diagonals behave and how many there are. */
export function DiagonalsLessonPage() {
  return (
    <Geo4LessonShell unit="diagonals">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

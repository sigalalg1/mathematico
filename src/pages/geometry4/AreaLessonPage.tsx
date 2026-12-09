import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { ArchitectDemo, CompositeDemo, CoverDemo, DimsDemo, SameAreaDemo, TilingDemo, UnitsDemo } from '../../components/geometry4/units/area/AreaDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.area.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'cover', titleKey: key('cover', 'title'), bodyKey: key('cover', 'body'), demo: <CoverDemo /> },
  { id: 'rows', titleKey: key('rows', 'title'), bodyKey: key('rows', 'body'), demo: <DimsDemo /> },
  { id: 'same', titleKey: key('same', 'title'), bodyKey: key('same', 'body'), demo: <SameAreaDemo /> },
  { id: 'units', titleKey: key('units', 'title'), bodyKey: key('units', 'body'), demo: <UnitsDemo /> },
  { id: 'tiles', titleKey: key('tiles', 'title'), bodyKey: key('tiles', 'body'), demo: <TilingDemo /> },
  { id: 'composite', titleKey: key('composite', 'title'), bodyKey: key('composite', 'body'), demo: <CompositeDemo /> },
  { id: 'architect', titleKey: key('architect', 'title'), bodyKey: key('architect', 'body'), demo: <ArchitectDemo /> },
];

/** Guided lesson: covering with unit squares, rows x columns, equal areas, units, tiles, composite shapes and a first architect plan. */
export function AreaLessonPage() {
  return (
    <Geo4LessonShell unit="area">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

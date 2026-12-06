import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import {
  DentDemo,
  ExampleGallery,
  GridBuilderDemo,
  NamesDemo,
  PolygonExplorer,
  QuadDemo,
  SidesVerticesDemo,
} from '../../components/geometry4/units/polygons/PolygonDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.polygons.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'what', titleKey: key('what', 'title'), bodyKey: key('what', 'body'), demo: <ExampleGallery /> },
  { id: 'rules', titleKey: key('rules', 'title'), bodyKey: key('rules', 'body'), demo: <ExampleGallery rules /> },
  { id: 'parts', titleKey: key('parts', 'title'), bodyKey: key('parts', 'body'), demo: <SidesVerticesDemo /> },
  { id: 'names', titleKey: key('names', 'title'), bodyKey: key('names', 'body'), demo: <NamesDemo /> },
  { id: 'explore', titleKey: key('explore', 'title'), bodyKey: key('explore', 'body'), demo: <PolygonExplorer /> },
  { id: 'dent', titleKey: key('dent', 'title'), bodyKey: key('dent', 'body'), demo: <DentDemo /> },
  { id: 'quad', titleKey: key('quad', 'title'), bodyKey: key('quad', 'body'), demo: <QuadDemo /> },
  { id: 'build', titleKey: key('build', 'title'), bodyKey: key('build', 'body'), demo: <GridBuilderDemo /> },
];

/** Guided lesson: what a polygon is and is not, parts, names, explorer, dents, squares/rectangles and a grid builder. */
export function PolygonsLessonPage() {
  return (
    <Geo4LessonShell unit="polygons">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

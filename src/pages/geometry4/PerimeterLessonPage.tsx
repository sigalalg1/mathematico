import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { BuildDemo, ExploreDemo, JoinDemo, RectDemo, SameDemo, StoryDemo, TraceDemo } from '../../components/geometry4/units/perimeter/PerimeterDemos';

const key = (id: string, part: 'title' | 'body') => `geometry4.perimeter.lesson.${id}.${part}`;

const STEPS: LessonStep[] = [
  { id: 'trace', titleKey: key('trace', 'title'), bodyKey: key('trace', 'body'), demo: <TraceDemo /> },
  { id: 'explore', titleKey: key('explore', 'title'), bodyKey: key('explore', 'body'), demo: <ExploreDemo /> },
  { id: 'rect', titleKey: key('rect', 'title'), bodyKey: key('rect', 'body'), demo: <RectDemo /> },
  { id: 'same', titleKey: key('same', 'title'), bodyKey: key('same', 'body'), demo: <SameDemo /> },
  { id: 'join', titleKey: key('join', 'title'), bodyKey: key('join', 'body'), demo: <JoinDemo /> },
  { id: 'story', titleKey: key('story', 'title'), bodyKey: key('story', 'body'), demo: <StoryDemo /> },
  { id: 'build', titleKey: key('build', 'title'), bodyKey: key('build', 'body'), demo: <BuildDemo /> },
];

/** Guided lesson: the path around a shape, perimeter against area, rectangles, equal areas and perimeters, joins and holes, stories, and a first build challenge. */
export function PerimeterLessonPage() {
  return (
    <Geo4LessonShell unit="perimeter">
      <StepLesson steps={STEPS} />
    </Geo4LessonShell>
  );
}

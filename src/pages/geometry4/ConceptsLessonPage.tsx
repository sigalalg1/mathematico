import { Geo4LessonShell } from '../../components/geometry4/StepLesson';
import { ConceptLibrary } from '../../components/geometry4/units/concepts/ConceptLibrary';

/** Fundamental concepts: an interactive concept library (definition, example, non-example and a demo for every concept). */
export function ConceptsLessonPage() {
  return (
    <Geo4LessonShell unit="concepts">
      <ConceptLibrary />
    </Geo4LessonShell>
  );
}

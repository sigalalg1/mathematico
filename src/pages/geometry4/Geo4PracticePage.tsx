import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import type { TrainingActivityDefinition } from '../../types/training';
import { Geo4QuestionView } from '../../components/geometry4/Geo4QuestionView';
import type { Geo4Question } from '../../geometry4/question';

/** Practice screen shared by all five Grade 4 geometry units: the training setup, session and results, with the geometry question view. */
export function Geo4PracticePage({ activity, unit }: { activity: TrainingActivityDefinition<Geo4Question>; unit: string }) {
  const { t } = useTranslation();
  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`geometry4.${unit}.title`}
      promptKey="geometry4.common.practicePrompt"
      contextLabel={t('grades.4')}
      backTo="/grade/4/geometry"
      backLabel={t('geometry4.hub.title')}
      renderQuestion={(props) => <Geo4QuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 1100, wrong: 2400 }}
    />
  );
}

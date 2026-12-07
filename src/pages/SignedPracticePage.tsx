import { useTranslation } from 'react-i18next';
import { SignedQuestionView } from '../components/signedNumbers/SignedQuestionView';
import { TrainingActivityScreen } from '../training/components/TrainingActivityScreen';
import type { SignedQuestion } from '../signedNumbers/question';
import type { TrainingActivityDefinition } from '../types/training';

const SIGNED_NUMBERS_PATH = '/grade/7/signed-numbers';

/**
 * Practice for one Signed Numbers unit. Every unit shares the same session
 * engine, the same setup screen (level, number of questions) and the same
 * question screen; only the question generator differs.
 */
export function SignedPracticePage({
  activity,
  titleKey,
  backTo = SIGNED_NUMBERS_PATH,
  backLabelKey = 'signedNumbersPage.title',
}: {
  activity: TrainingActivityDefinition<SignedQuestion>;
  titleKey: string;
  /** Where the back link goes; defaults to the Signed Numbers topic. */
  backTo?: string;
  backLabelKey?: string;
}) {
  const { t } = useTranslation();
  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={titleKey}
      promptKey="signedFoundation.common.promptHeading"
      contextLabel={t('grades.7')}
      backTo={backTo}
      backLabel={t(backLabelKey)}
      renderQuestion={(props) => <SignedQuestionView {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 1500, wrong: 3500 }}
    />
  );
}

import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import { findGrade6MotionNumbersTopic } from './registry';
import { Grade6MotionNumbersQuestionView } from './QuestionView';

/** One practice activity of a Grade 6 motionNumbers topic: the shared training setup, session and results around the Grade 5 decimals and percent question view (shared). */
export function Grade6MotionNumbersActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade6MotionNumbersTopic(topicId);
  const activity = definition?.activities.find((candidate) => candidate.id === activityId);

  if (!definition || !activity) return <Navigate to={definition?.topic.path ?? '/grade/6'} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.6')}
      backTo={definition.topic.path ?? '/grade/6'}
      backLabel={t(definition.titleKey)}
      renderQuestion={(props) => <Grade6MotionNumbersQuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 2200 }}
    />
  );
}

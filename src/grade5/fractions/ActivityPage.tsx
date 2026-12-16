import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import { findGrade5FractionsTopic } from './registry';
import { Grade5QuestionView } from './QuestionView';

/** One practice activity of a Grade 5 fractions topic: the shared training setup, session and results around the Grade 5 question view. */
export function Grade5FractionsActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade5FractionsTopic(topicId);
  const activity = definition?.activities.find((candidate) => candidate.id === activityId);

  if (!definition || !activity) return <Navigate to={definition?.topic.path ?? '/grade/5'} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.5')}
      backTo={definition.topic.path ?? '/grade/5'}
      backLabel={t(definition.titleKey)}
      renderQuestion={(props) => <Grade5QuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 2200 }}
    />
  );
}

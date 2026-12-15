import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import { findGrade3bTopic } from './registry';
import { Grade3bQuestionView } from './QuestionView';

/** One practice activity of a Grade 3 multiplication/division/rules topic: the shared training setup, session and results around the Grade 3 question view. */
export function Grade3bActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade3bTopic(topicId);
  const activity = definition?.activities.find((candidate) => candidate.id === activityId);

  if (!definition || !activity) return <Navigate to={definition?.topic.path ?? '/grade/3'} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.3')}
      backTo={definition.topic.path ?? '/grade/3'}
      backLabel={t(definition.titleKey)}
      renderQuestion={(props) => <Grade3bQuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 1800 }}
    />
  );
}

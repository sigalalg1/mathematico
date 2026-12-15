import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../training/components/TrainingActivityScreen';
import { findGrade1LateTopic } from './registry';
import { Grade1LateQuestionView } from './QuestionView';

/** One practice activity of a Grade 1 topic: the shared training setup, session and results around the Grade 1 question view. */
export function Grade1LateActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade1LateTopic(topicId);
  const activity = definition?.activities.find((candidate) => candidate.id === activityId);

  if (!definition || !activity) return <Navigate to={definition?.topic.path ?? '/grade/1'} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.1')}
      backTo={definition.topic.path ?? '/grade/1'}
      backLabel={t(definition.titleKey)}
      renderQuestion={(props) => <Grade1LateQuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 1800 }}
    />
  );
}

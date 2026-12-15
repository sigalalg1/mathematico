import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import { findGrade2Book8Topic } from './registry';
import { Book8QuestionView } from './QuestionView';

/** One practice activity of a book 8 topic: the shared training setup, session and results around the book 8 question view. */
export function Book8ActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade2Book8Topic(topicId);
  const activity = definition?.activities.find((candidate) => candidate.id === activityId);

  if (!definition || !activity) return <Navigate to={definition?.topic.path ?? '/grade/2'} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.2')}
      backTo={definition.topic.path ?? '/grade/2'}
      backLabel={t(definition.titleKey)}
      renderQuestion={(props) => <Book8QuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 1800 }}
    />
  );
}

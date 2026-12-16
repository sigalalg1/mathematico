import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import { findGrade1BooksTopic } from './registry';
import { Grade1BooksQuestionView } from './QuestionView';

/** One practice activity of a Grade 1 book-gap topic: the shared training setup, session and results around the question view. */
export function Grade1BooksActivityPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { activityId } = useParams<{ activityId: string }>();
  const definition = findGrade1BooksTopic(topicId);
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
      renderQuestion={(props) => <Grade1BooksQuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 900, wrong: 2000 }}
    />
  );
}

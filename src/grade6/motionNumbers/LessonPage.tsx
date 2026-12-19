import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { Mascot } from '../../components/primary/Mascot';
import { findGrade6MotionNumbersTopic } from './registry';
import { Grade5Visual } from '../../grade5/decimals/QuestionView';
import { RichMath } from '../../grade5/decimals/visuals/RichMath';
import '../../grade1/grade1.css';
import '../../grade5/decimals/grade5Decimals.css';

/** A short, visual, step-by-step lesson: one picture and one sentence at a time, with back and next buttons. */
export function Grade6MotionNumbersLessonPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const { lessonId } = useParams<{ lessonId: string }>();
  const [step, setStep] = useState(0);
  const definition = findGrade6MotionNumbersTopic(topicId);
  const lesson = definition?.lessons.find((candidate) => candidate.id === lessonId);
  if (!definition || !lesson) return <Navigate to={definition?.topic.path ?? '/grade/6'} replace />;

  const current = lesson.steps[step];
  const last = step === lesson.steps.length - 1;
  const base = `grade6MotionNumbers.lessons.${lesson.id}`;

  return (
    <PageLayout title={t(`${base}.tileTitle`)} context={t('grades.6')} backTo={definition.topic.path} backLabel={t(definition.titleKey)} variant="game">
      <section className="g1-lesson g5-lesson" data-testid="g5-lesson">
        <div
          className="g1-lesson-dots"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={lesson.steps.length}
          aria-valuenow={step + 1}
          aria-label={t('grade5Dec.common.lesson.progress', { current: step + 1, total: lesson.steps.length })}
        >
          {lesson.steps.map((item, index) => (
            <span key={item.key} className={`g1-lesson-dot${index <= step ? ' is-done' : ''}`} aria-hidden="true" />
          ))}
        </div>
        <div className="g5-lesson-ask">
          <Mascot className="g1-mascot" pose="happy" />
          <h2 className="g1-prompt">{t(`${base}.steps.${current.key}.title`)}</h2>
        </div>
        <div className="g5-lesson-picture">
          <Grade5Visual visual={current.visual} />
          {current.equation && <RichMath className="g5-lesson-equation" text={current.equation} size="lg" />}
        </div>
        <p className="g1-lesson-body">{t(`${base}.steps.${current.key}.body`)}</p>
        <div className="g1-lesson-actions">
          <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
            {t('grade5Dec.common.lesson.back')}
          </button>
          {last ? (
            <Link className="btn btn-primary" to={definition.topic.path ?? '/grade/6'} data-testid="g5-lesson-done">
              {t('grade5Dec.common.lesson.done')}
            </Link>
          ) : (
            <button type="button" className="btn btn-primary" data-testid="g5-lesson-next" onClick={() => setStep(step + 1)}>
              {t('grade5Dec.common.lesson.next')}
            </button>
          )}
        </div>
      </section>
    </PageLayout>
  );
}

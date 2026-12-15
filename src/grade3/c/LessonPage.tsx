import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { MathText } from '../../components/MathText';
import { Mascot } from '../../components/primary/Mascot';
import { G3_LESSONS } from './lessons';
import { findGrade3cTopic } from './registry';
import { Visual } from './visuals/Visual';
import './grade3c.css';

/** The short lesson of a topic: a few pictures, one sentence each, then on to the practice list. */
export function Grade3cLessonPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const definition = findGrade3cTopic(topicId);
  if (!definition) return <Navigate to="/grade/3" replace />;

  const steps = G3_LESSONS[definition.lesson];
  const current = steps[step];
  const last = step === steps.length - 1;
  const p = `grade3c.lesson.${definition.lesson}`;

  return (
    <PageLayout title={t(`${p}.title`)} subtitle={t(`${p}.intro`)} context={t('grades.3')} backTo={definition.topic.path ?? '/grade/3'} backLabel={t(definition.titleKey)}>
      <div className="g3c-lesson" data-testid="g3c-lesson">
        <div className="g3c-lesson-dots" role="img" aria-label={t('grade3c.lesson.progress', { current: step + 1, total: steps.length })}>
          {steps.map((entry, index) => (
            <span key={entry.key} className={index <= step ? 'g3c-lesson-dot is-done' : 'g3c-lesson-dot'} />
          ))}
        </div>
        <Mascot className="g3c-lesson-mascot" pose={last ? 'celebrate' : 'happy'} />
        <section className="g3c-lesson-step" key={current.key} data-testid={`g3c-lesson-step-${current.key}`} aria-live="polite">
          <h2 className="g3c-lesson-title">{t(`${p}.steps.${current.key}.title`)}</h2>
          <div className="g3c-visual">
            <Visual visual={current.visual} />
          </div>
          {current.equation && (
            <div className="g3c-lesson-equation">
              <MathText>{current.equation}</MathText>
            </div>
          )}
          <p className="g3c-lesson-body">{t(`${p}.steps.${current.key}.body`)}</p>
        </section>
        <div className="g3c-lesson-actions">
          {step > 0 && (
            <button type="button" className="btn btn-secondary" data-testid="g3c-lesson-prev" onClick={() => setStep(step - 1)}>
              {t('grade3c.lesson.previous')}
            </button>
          )}
          {!last && (
            <button type="button" className="btn btn-primary" data-testid="g3c-lesson-next" onClick={() => setStep(step + 1)}>
              {t('grade3c.lesson.next')}
            </button>
          )}
          {last && (
            <Link className="btn btn-primary" data-testid="g3c-lesson-practice" to={definition.topic.path ?? '/grade/3'}>
              {t('grade3c.lesson.toPractice')}
            </Link>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

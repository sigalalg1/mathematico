import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { MathText } from '../../components/MathText';
import { Mascot } from '../../components/primary/Mascot';
import { G3_LESSONS } from './lessons';
import { findGrade3bTopic } from './registry';
import { Visual } from './visuals/Visual';
import '../../grade2/b/grade2b.css';
import './grade3b.css';

/** The short lesson of a topic: a few pictures, one sentence each, then on to the practice list. */
export function Grade3bLessonPage({ topicId }: { topicId: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const definition = findGrade3bTopic(topicId);
  if (!definition) return <Navigate to="/grade/3" replace />;

  const steps = G3_LESSONS[definition.lesson];
  const current = steps[step];
  const last = step === steps.length - 1;
  const p = `grade3b.lesson.${definition.lesson}`;

  return (
    <PageLayout title={t(`${p}.title`)} subtitle={t(`${p}.intro`)} context={t('grades.3')} backTo={definition.topic.path ?? '/grade/3'} backLabel={t(definition.titleKey)}>
      <div className="g2b-lesson" data-testid="g3b-lesson">
        <div className="g2b-lesson-dots" role="img" aria-label={t('grade3b.lesson.progress', { current: step + 1, total: steps.length })}>
          {steps.map((entry, index) => (
            <span key={entry.key} className={index <= step ? 'g2b-lesson-dot is-done' : 'g2b-lesson-dot'} />
          ))}
        </div>
        <Mascot className="g2b-lesson-mascot" pose={last ? 'celebrate' : 'happy'} />
        <section className="g2b-lesson-step" key={current.key} data-testid={`g3b-lesson-step-${current.key}`} aria-live="polite">
          <h2 className="g2b-lesson-title">{t(`${p}.steps.${current.key}.title`)}</h2>
          <div className="g2b-visual">
            <Visual visual={current.visual} />
          </div>
          <div className="g2b-lesson-equation">
            <MathText>{current.equation}</MathText>
          </div>
          <p className="g2b-lesson-body">{t(`${p}.steps.${current.key}.body`)}</p>
        </section>
        <div className="g2b-lesson-actions">
          {step > 0 && (
            <button type="button" className="btn btn-secondary" data-testid="g3b-lesson-prev" onClick={() => setStep(step - 1)}>
              {t('grade3b.lesson.previous')}
            </button>
          )}
          {!last && (
            <button type="button" className="btn btn-primary" data-testid="g3b-lesson-next" onClick={() => setStep(step + 1)}>
              {t('grade3b.lesson.next')}
            </button>
          )}
          {last && (
            <Link className="btn btn-primary" data-testid="g3b-lesson-practice" to={definition.topic.path ?? '/grade/3'}>
              {t('grade3b.lesson.toPractice')}
            </Link>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

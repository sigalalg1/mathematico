import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './LessonSteps.css';

export interface LessonStep {
  /** Stable id, used for test ids. */
  id: string;
  /** Translated heading of the step. */
  title: string;
  /** What the student sees and does in this step. May hold interactive demos. */
  body: ReactNode;
}

/**
 * A short, step-by-step lesson: one idea per step, back/next controls and a
 * progress indicator. Steps are plain content, so each lesson can put its own
 * interactive demonstration in them. A student who already knows the idea can
 * jump to any step.
 */
export function LessonSteps({ steps, onDone }: { steps: LessonStep[]; onDone?: ReactNode }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  return (
    <div className="lsteps" data-testid="lesson-steps">
      <ol className="lsteps-dots" aria-label={t('signedFoundation.lessonSteps.progress')}>
        {steps.map((item, at) => (
          <li key={item.id}>
            <button
              type="button"
              className={`lsteps-dot${at === index ? ' is-current' : ''}${at < index ? ' is-done' : ''}`}
              aria-current={at === index ? 'step' : undefined}
              aria-label={t('signedFoundation.lessonSteps.goTo', { position: at + 1, title: item.title })}
              data-testid={`lesson-dot-${at}`}
              onClick={() => setIndex(at)}
            >
              {at + 1}
            </button>
          </li>
        ))}
      </ol>
      <section className="lsteps-step" data-testid={`lesson-step-${step.id}`} aria-labelledby="lsteps-title">
        <h2 id="lsteps-title" className="lsteps-title">
          {step.title}
        </h2>
        {step.body}
      </section>
      <div className="lsteps-actions">
        <button type="button" className="btn btn-secondary" data-testid="lesson-back" disabled={index === 0} onClick={() => setIndex((current) => current - 1)}>
          {t('signedFoundation.lessonSteps.back')}
        </button>
        {last ? (
          onDone
        ) : (
          <button type="button" className="btn btn-primary" data-testid="lesson-next" onClick={() => setIndex((current) => current + 1)}>
            {t('signedFoundation.lessonSteps.next')}
          </button>
        )}
      </div>
    </div>
  );
}

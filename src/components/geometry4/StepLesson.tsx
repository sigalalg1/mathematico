import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../PageLayout';
import './StepLesson.css';

export interface LessonStep {
  id: string;
  /** i18n keys; the body may use `bodyParams`. */
  titleKey: string;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  /** An interactive demonstration or illustration for this step. Receives nothing: keep its state inside. */
  demo?: ReactNode;
}

interface Geo4LessonShellProps {
  /** Unit id, e.g. `triangles` — title comes from `geometry4.<unit>.title`. */
  unit: string;
  children: ReactNode;
}

/** Page chrome shared by every Grade 4 geometry lesson. Lessons never record a practice session. */
export function Geo4LessonShell({ unit, children }: Geo4LessonShellProps) {
  const { t } = useTranslation();
  return (
    <PageLayout
      title={t(`geometry4.${unit}.title`)}
      subtitle={t(`geometry4.${unit}.lessonName`)}
      context={t('grades.4')}
      backTo="/grade/4/geometry"
      backLabel={t('geometry4.hub.title')}
    >
      <div className="geo4-lesson" data-testid="geo4-lesson" data-unit={unit}>
        {children}
      </div>
    </PageLayout>
  );
}

/** A simple guided lesson: one idea per screen, a demonstration, Previous / Next. Units may build their own page instead. */
export function StepLesson({ steps }: { steps: LessonStep[] }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  return (
    <div className="geo4-steps">
      <p className="geo4-step-count" aria-live="polite">
        {t('geometry4.common.stepOf', { current: index + 1, total: steps.length })}
      </p>
      <div className="geo4-step-dots" aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s.id} className={`geo4-step-dot${i === index ? ' is-current' : i < index ? ' is-done' : ''}`} />
        ))}
      </div>
      <h2 className="geo4-step-title" data-testid="geo4-step-title">{t(step.titleKey)}</h2>
      <p className="geo4-step-body">{t(step.bodyKey, step.bodyParams)}</p>
      {step.demo && <div className="geo4-step-demo">{step.demo}</div>}
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" disabled={index === 0} onClick={() => setIndex(index - 1)} data-testid="geo4-prev">
          {t('geometry4.common.previous')}
        </button>
        {last ? (
          <Link className="geo4-primary geo4-link-button" to="/grade/4/geometry" data-testid="geo4-finish">
            {t('geometry4.common.finish')}
          </Link>
        ) : (
          <button type="button" className="geo4-primary" onClick={() => setIndex(index + 1)} data-testid="geo4-next">
            {t('geometry4.common.next')}
          </button>
        )}
      </div>
    </div>
  );
}

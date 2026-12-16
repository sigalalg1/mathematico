import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PERSONAL_QUESTION_COUNT } from '../../exam/personalPractice';
import { PRACTICE_LEVELS, type PersonalChoice, type PracticeLevel } from '../../exam/practiceLevel';

interface PersonalChooserProps {
  /** Grades that have practice content (never an empty one). */
  grades: readonly number[];
  initial: { gradeId: number; level: PracticeLevel | null };
  /** True when medium and hard are locked on this plan (the dialog says what will happen instead). */
  levelsLocked: boolean;
  onStart: (choice: PersonalChoice) => void;
  onClose: () => void;
}

/** The small "which grade, which level" step of "my practice" on the home screen. */
export function PersonalChooser({ grades, initial, levelsLocked, onStart, onClose }: PersonalChooserProps) {
  const { t } = useTranslation();
  const [gradeId, setGradeId] = useState(initial.gradeId);
  const [level, setLevel] = useState<PracticeLevel>(initial.level ?? 'easy');
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="cxe-backdrop cxp-backdrop" data-testid="personal-chooser" onClick={onClose}>
      <div
        className="cxe-dialog cxp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="personal-chooser-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="personal-chooser-title">{t('primary.notebook.home.personal.chooserTitle')}</h2>
        <p className="cxp-hint">{t('primary.notebook.home.personal.howBody', { count: PERSONAL_QUESTION_COUNT })}</p>

        <p className="cxp-caption" aria-hidden="true">{t('primary.notebook.home.personal.gradeGroup')}</p>
        <div role="radiogroup" aria-label={t('primary.notebook.home.personal.gradeGroup')} className="cxp-chips" data-testid="personal-grades">
          {grades.map((grade) => (
            <button
              key={grade}
              type="button"
              role="radio"
              aria-checked={grade === gradeId}
              className="cxp-chip"
              data-testid={`personal-grade-${grade}`}
              onClick={() => setGradeId(grade)}
            >
              {t(`grades.${grade}`)}
            </button>
          ))}
        </div>

        <p className="cxp-caption" aria-hidden="true">{t('primary.notebook.home.personal.levelGroup')}</p>
        <div role="radiogroup" aria-label={t('primary.notebook.home.personal.levelGroup')} className="cxp-chips cxp-levels" data-testid="personal-levels">
          {PRACTICE_LEVELS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === level}
              className="cxp-chip"
              data-testid={`personal-level-${value}`}
              onClick={() => setLevel(value)}
            >
              {t(`primary.notebook.home.personal.level.${value}`)}
            </button>
          ))}
        </div>

        {levelsLocked && level !== 'easy' && (
          <p className="cxp-hint" role="status" data-testid="personal-level-locked">
            {t('primary.notebook.home.personal.levelNoteLocked')}
          </p>
        )}

        <div className="cxe-dialog-actions">
          <button type="button" ref={startRef} className="btn btn-primary" data-testid="personal-chooser-start" onClick={() => onStart({ gradeId, level })}>
            {t('primary.notebook.home.personal.chooserStart')}
          </button>
          <button type="button" className="btn cx-btn-outline" data-testid="personal-chooser-close" onClick={onClose}>
            {t('primary.notebook.home.personal.chooserClose')}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { examActivityLabel, getExamActivity } from '../../../exam/examCatalog';
import { analyzeTeacherMessage, type TeacherAnalysis } from '../../../exam/teacherMessage';

export interface TeacherApplyOutcome {
  /** Activities the selection did not have before. */
  added: number;
  /** Picked activities left out because the exam is full. */
  droppedByLimit: number;
}

export interface TeacherResult {
  analysis: TeacherAnalysis;
  outcome: TeacherApplyOutcome;
}

interface TeacherMessagePanelProps {
  /** Text pasted into the search box (already read and applied: `initialResult`), or empty. */
  initialText: string;
  initialResult: TeacherResult | null;
  /** The grade chosen in the filter, used when the message names none. */
  chosenGrade: number;
  isUsable: (activityId: string) => boolean;
  isLocked: (activityId: string) => boolean;
  /** Adds the picked activities to the exam and says what happened. */
  onApply: (analysis: TeacherAnalysis) => TeacherApplyOutcome;
  onClose: () => void;
}

/** "Paste the teacher's message" (/exam): the message is read on the device and the matching activities are picked. */
export function TeacherMessagePanel({ initialText, initialResult, chosenGrade, isUsable, isLocked, onApply, onClose }: TeacherMessagePanelProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialText);
  const [result, setResult] = useState<TeacherResult | null>(initialResult);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const run = (message: string) => {
    if (!message.trim()) return;
    const analysis = analyzeTeacherMessage(message, { fallbackGrade: chosenGrade, isUsable, isLocked });
    setResult({ analysis, outcome: onApply(analysis) });
  };

  useEffect(() => {
    // Opened by the button: ready for the paste.
    if (!initialResult) textareaRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gradeName = (gradeId: number) => t(`grades.${gradeId}`);
  const analysis = result?.analysis;

  return (
    <section className="cxe-teacher" aria-labelledby="exam-teacher-title" data-testid="exam-teacher">
      <div className="cxe-teacher-head">
        <h2 id="exam-teacher-title" className="cxe-teacher-title">
          {t('primary.exam.teacher.title')}
        </h2>
        <button type="button" className="cx-inline-link" data-testid="exam-teacher-close" onClick={onClose}>
          {t('primary.exam.teacher.close')}
        </button>
      </div>
      <p className="cxt-note">{t('primary.exam.teacher.help')}</p>
      <textarea
        ref={textareaRef}
        className="cxe-teacher-input"
        rows={5}
        value={text}
        aria-label={t('primary.exam.teacher.inputLabel')}
        placeholder={t('primary.exam.teacher.placeholder')}
        data-testid="exam-teacher-input"
        onChange={(event) => setText(event.target.value)}
      />
      <div className="cxe-teacher-actions">
        <button type="button" className="btn btn-soft" disabled={!text.trim()} data-testid="exam-teacher-run" onClick={() => run(text)}>
          {t('primary.exam.teacher.run')}
        </button>
        <small className="cxt-note">{t('primary.exam.teacher.privacy')}</small>
      </div>

      {analysis && result && (
        <div className="cxe-teacher-result" role="status" data-testid="exam-teacher-result">
          <p className="cxe-teacher-grade" data-testid="exam-teacher-grade">
            {analysis.gradeFromMessage
              ? t('primary.exam.teacher.gradeFromMessage', { grade: gradeName(analysis.grade) })
              : t('primary.exam.teacher.gradeChosen', { grade: gradeName(analysis.grade) })}
          </p>
          {analysis.activityIds.length === 0 ? (
            <p data-testid="exam-teacher-none">{t('primary.exam.teacher.none')}</p>
          ) : (
            <>
              <p data-testid="exam-teacher-added">{t('primary.exam.teacher.added', { count: result.outcome.added })}</p>
              <ul className="cxe-teacher-list" data-testid="exam-teacher-matched">
                {analysis.matched.map((line, index) => (
                  <li key={`${index}-${line.text}`}>
                    <span className="cxe-teacher-line">{line.text}</span>
                    <span className="cxe-teacher-arrow" aria-hidden="true">
                      {t('primary.exam.teacher.arrow')}
                    </span>
                    <span>
                      {line.picks.length === 0
                        ? t('primary.exam.teacher.alreadyPicked')
                        : line.picks
                            .map((pick) => {
                              const activity = getExamActivity(pick.activityId);
                              const name = activity ? examActivityLabel(t, activity) : pick.activityId;
                              return pick.gradeId === analysis.grade ? name : t('primary.exam.teacher.otherGrade', { name, grade: gradeName(pick.gradeId) });
                            })
                            .join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.outcome.droppedByLimit > 0 && (
            <p className="cxt-lock-note" data-testid="exam-teacher-limit">
              {t('primary.exam.teacher.limit', { count: result.outcome.droppedByLimit })}
            </p>
          )}
          {analysis.unmatched.length > 0 && (
            <div data-testid="exam-teacher-unmatched">
              <p className="cxe-teacher-sub">{t('primary.exam.teacher.unmatched')}</p>
              <ul className="cxe-teacher-list">
                {analysis.unmatched.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {analysis.locked.length > 0 && (
            <div data-testid="exam-teacher-locked">
              <p className="cxe-teacher-sub">{t('primary.exam.teacher.locked')}</p>
              <ul className="cxe-teacher-list">
                {analysis.locked.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

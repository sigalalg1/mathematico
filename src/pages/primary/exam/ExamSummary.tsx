import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { subjectToneForTopic } from '../../../topicsPicker/subjectTone';
import { Mascot } from '../../../components/primary/Mascot';
import { MIN_ANSWERED_FOR_SUMMARY } from '../../../exam/examComposer';
import { examActivityLabel, getExamActivity } from '../../../exam/examCatalog';
import { recordExamResults } from '../../../exam/examRecording';
import { summarizeExam, type Exam, type ExamAnswer } from '../../../exam/examSession';
import { PercentRing } from '../../../components/primary/PercentRing';
import { MistakesReview } from '../../../components/primary/MistakesReview';
import { percentCorrect, reviewItemsFromExam } from '../../../components/primary/summaryReview';
import { buildStartPath, resolveCount } from '../../../topicsPicker/catalog';

interface ExamSummaryProps {
  exam: Exam;
  answers: ExamAnswer[];
  userId: string | null;
  onAgain: () => void;
  onEdit: () => void;
}

/**
 * Per-topic summary of a finished exam. Plain numbers only: right out of answered, skipped on its own line
 * (never counted as wrong), and "not enough checked yet" under `MIN_ANSWERED_FOR_SUMMARY` answers. No grade,
 * no mastery wording. Saves the answers once, through the existing per-activity tracking.
 */
export function ExamSummary({ exam, answers, userId, onAgain, onEdit }: ExamSummaryProps) {
  const { t } = useTranslation();
  const summary = useMemo(() => summarizeExam(exam, answers), [exam, answers]);
  const [recorded, setRecorded] = useState<number | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void recordExamResults(exam, answers, userId).then(setRecorded);
  }, [exam, answers, userId]);

  const practice = summary.perActivity.filter((item) => item.weak || item.skipped > 0);
  const reviewItems = useMemo(() => reviewItemsFromExam(exam, answers), [exam, answers]);
  const percent = percentCorrect(summary.correct, summary.answered);
  const [tab, setTab] = useState<'results' | 'practice' | 'review'>('results');
  const activeTab = tab === 'practice' && practice.length > 0 ? 'practice' : tab === 'review' && reviewItems.length > 0 ? 'review' : 'results';

  return (
    <div className="cxe-summary" data-testid="exam-summary">
      <div className="cxe-summary-head">
        <Mascot className="cxe-summary-fox" pose="celebrate" />
        <p className="cxe-total" data-testid="exam-total">
          {summary.answered > 0 ? t('primary.exam.summary.total', { answered: summary.answered, correct: summary.correct }) : t('primary.exam.summary.totalNone')}
        </p>
        {summary.skipped > 0 && (
          <p className="cxt-note" data-testid="exam-skipped-total">
            {t('primary.exam.summary.skipped', { count: summary.skipped })}
          </p>
        )}
      </div>

      {summary.answered > 0 && summary.skipped === 0 && reviewItems.length === 0 && (
        <p className="sr-praise" data-testid="review-praise">{t('primary.exam.review.praise')}</p>
      )}

      <div className="cxe-stats-row">
      {summary.answered > 0 && <PercentRing percent={percent} label={t('primary.exam.summary.percentLabel', { percent })} testId="exam-percent" />}
      <div className="cxe-stats">
        <div className="cxe-stat cxe-stat-teal">
          <strong>{summary.answered}</strong>
          <span>{t('primary.notebook.exam.summaryStats.answered')}</span>
        </div>
        <div className="cxe-stat cxe-stat-orange">
          <strong>{summary.correct}</strong>
          <span>{t('primary.notebook.exam.summaryStats.correct')}</span>
        </div>
        <div className="cxe-stat cxe-stat-lime">
          <strong>{summary.skipped}</strong>
          <span>{t('primary.notebook.exam.summaryStats.skipped')}</span>
        </div>
      </div>
      </div>

      <div className="cxe-tabs cxe-summary-tabs" role="group" aria-label={t('primary.notebook.exam.summaryStats.topicsTitle')}>
        <button type="button" className={`cxe-tab${activeTab === 'results' ? ' is-active' : ''}`} aria-pressed={activeTab === 'results'} data-testid="exam-tab-results" onClick={() => setTab('results')}>
          {t('primary.notebook.exam.summaryStats.topicsTitle')}
        </button>
        {reviewItems.length > 0 && <button type="button" className={`cxe-tab${activeTab === 'review' ? ' is-active' : ''}`} aria-pressed={activeTab === 'review'} data-testid="exam-tab-review" onClick={() => setTab('review')}>
          {t('primary.exam.review.button')}
        </button>}
        {practice.length > 0 && (
          <button type="button" className={`cxe-tab${activeTab === 'practice' ? ' is-active' : ''}`} aria-pressed={activeTab === 'practice'} data-testid="exam-tab-practice" onClick={() => setTab('practice')}>
            {t('primary.exam.summary.practiceTitle')}
          </button>
        )}
      </div>

      <div className="cxe-summary-body">
      {activeTab === 'results' && (
      <ul className="cxe-results" aria-label={t('primary.exam.summary.listLabel')}>
        {summary.perActivity.map((item) => {
          const activity = getExamActivity(item.activityId);
          if (!activity) return null;
          return (
            <li className="cxe-result" key={item.activityId} data-subject={subjectToneForTopic(activity.topicId)} data-testid={`exam-result-${item.activityId}`}>
              <div className="cxe-result-main">
                <strong className="cxe-result-name">{examActivityLabel(t, activity)}</strong>
                <small>{t(`grades.${activity.gradeId}`)}</small>
                {item.answered > 0 && (
                  <div className="sr-bar" aria-hidden="true" data-testid={`exam-bar-${item.activityId}`}>
                    <span style={{ width: `${percentCorrect(item.correct, item.answered)}%` }} />
                  </div>
                )}
              </div>
              <div className="cxe-result-numbers">
                {item.answered > 0 ? (
                  <span className="cxe-result-score" dir="auto" data-testid={`exam-score-${item.activityId}`}>
                    {t('primary.exam.summary.topicResult', { correct: item.correct, answered: item.answered })}
                  </span>
                ) : null}
                {item.skipped > 0 && (
                  <span className="cxe-chip" data-testid={`exam-skipped-${item.activityId}`}>
                    <span aria-hidden="true">↷ </span>
                    {t('primary.exam.summary.skippedInTopic', { count: item.skipped })}
                  </span>
                )}
                {!item.enough && (
                  <span className="cxe-chip cxe-chip-soft" data-testid={`exam-notenough-${item.activityId}`}>
                    <span aria-hidden="true">… </span>
                    {t('primary.exam.summary.notEnough')}
                  </span>
                )}
                {item.weak && (
                  <span className="cxe-chip cxe-chip-weak" data-testid={`exam-weak-${item.activityId}`}>
                    <span aria-hidden="true">↻ </span>
                    {t('primary.exam.summary.weak')}
                  </span>
                )}
              </div>
              {!item.enough && (
                <p className="cxt-note cxe-result-why">
                  {t('primary.exam.summary.notEnoughWhy', { min: MIN_ANSWERED_FOR_SUMMARY, answered: item.answered })}
                </p>
              )}
              {item.weak && <p className="cxt-note cxe-result-why">{t('primary.exam.summary.weakWhy', { min: MIN_ANSWERED_FOR_SUMMARY })}</p>}
            </li>
          );
        })}
      </ul>
      )}

      {activeTab === 'review' && (
        <MistakesReview items={reviewItems} />
      )}

      {activeTab === 'practice' && (
      <div className="cxe-practice">
          <ul className="cxe-practice-list">
            {practice.map((item) => {
              const activity = getExamActivity(item.activityId)!;
              return (
                <li key={item.activityId}>
                  <Link
                    className="btn cx-btn-outline"
                    data-testid={`exam-practice-${item.activityId}`}
                    to={buildStartPath(activity, resolveCount(activity, null))}
                  >
                    {t('primary.exam.summary.practice', { name: examActivityLabel(t, activity) })}
                  </Link>
                  {!item.weak && <small className="cxt-note">{t('primary.exam.summary.skippedPractice')}</small>}
                </li>
              );
            })}
          </ul>
      </div>
      )}
      </div>

      <p className="cxt-note" role="status" data-testid="exam-recorded">
        {recorded === null ? ' ' : recorded > 0 ? t('primary.exam.summary.recorded') : t('primary.exam.summary.notRecorded')}
      </p>

      <div className="cxe-summary-actions">
        <button type="button" className="btn btn-primary" data-testid="exam-again" onClick={onAgain}>
          {t('primary.exam.summary.again')}
        </button>
        <button type="button" className="btn cx-btn-outline" data-testid="exam-edit" onClick={onEdit}>
          {t('primary.exam.summary.edit')}
        </button>
        <Link className="btn cx-btn-outline" to="/home" data-testid="exam-home">
          {t('primary.exam.summary.home')}
        </Link>
      </div>
    </div>
  );
}

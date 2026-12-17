import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../MathText';
import { resolveReviewPrompt, type ReviewItem } from './summaryReview';
import './summaryReview.css';

// The real question views are heavy; they load only when a child opens "show the full question".
const FullQuestion = lazy(() => import('./FullQuestion'));

function ReviewRow({ item }: { item: ReviewItem }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const canExpand = Boolean(item.activityId && item.question);
  return (
    <li className="sr-item" data-status={item.status} data-testid="review-item">
      <MathText className="sr-prompt">{resolveReviewPrompt(item, (key, params) => String(t(key, params as never)), (key) => i18n.exists(key))}</MathText>
      <p className="sr-line sr-mine" data-testid="review-mine">
        <span className="sr-tag">{item.status === 'skipped' ? t('primary.exam.review.skippedTag') : t('primary.exam.review.yours')}</span>
        {item.value !== null && <MathText className="sr-val">{item.value}</MathText>}
      </p>
      <p className="sr-line sr-right" data-testid="review-correct">
        <span className="sr-tag">
          <span aria-hidden="true">✓ </span>
          {t('primary.exam.review.correct')}
        </span>
        <MathText className="sr-val">{item.correctAnswer}</MathText>
      </p>
      {canExpand && (
        <>
          <button type="button" className="cx-inline-link sr-toggle" aria-expanded={open} data-testid="review-toggle" onClick={() => setOpen((v) => !v)}>
            {t(open ? 'primary.exam.review.hideFull' : 'primary.exam.review.showFull')}
          </button>
          {open && item.activityId && item.question && (
            <Suspense fallback={null}>
              <FullQuestion activityId={item.activityId} question={item.question} value={item.value} correctAnswer={item.correctAnswer} />
            </Suspense>
          )}
        </>
      )}
    </li>
  );
}

/** Read-only list of the questions that were not right, each with the correct answer. */
export function MistakesReview({ items }: { items: ReviewItem[] }) {
  const { t } = useTranslation();
  return (
    <ol className="sr-list" aria-label={t('primary.exam.review.listLabel')} data-testid="review-list">
      {items.map((item) => (
        <ReviewRow key={item.key} item={item} />
      ))}
    </ol>
  );
}

import { useTranslation } from 'react-i18next';
import { MathText } from '../MathText';
import type { ReviewItem } from './summaryReview';
import './summaryReview.css';

/** Read-only list of the questions that were not right, each with the correct answer. */
export function MistakesReview({ items }: { items: ReviewItem[] }) {
  const { t } = useTranslation();
  return (
    <ol className="sr-list" aria-label={t('primary.exam.review.listLabel')} data-testid="review-list">
      {items.map((item) => (
        <li className="sr-item" key={item.key} data-status={item.status} data-testid="review-item">
          <MathText className="sr-prompt">{item.prompt}</MathText>
          <p className="sr-line sr-mine" data-testid="review-mine">
            <span className="sr-tag">
              {item.status === 'skipped' ? t('primary.exam.review.skippedTag') : t('primary.exam.review.yours')}
            </span>
            {item.value !== null && <MathText className="sr-val">{item.value}</MathText>}
          </p>
          <p className="sr-line sr-right" data-testid="review-correct">
            <span className="sr-tag">
              <span aria-hidden="true">✓ </span>
              {t('primary.exam.review.correct')}
            </span>
            <MathText className="sr-val">{item.correctAnswer}</MathText>
          </p>
        </li>
      ))}
    </ol>
  );
}

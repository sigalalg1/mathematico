import { SignedPracticePage } from './SignedPracticePage';
import { addSubReviewActivity } from '../signedNumbers/units/addSubReviewQuestions';

export function SignedAddSubReviewPage() {
  return <SignedPracticePage activity={addSubReviewActivity} titleKey="signedFoundation.review.gameName" />;
}

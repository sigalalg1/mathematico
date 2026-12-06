import { SignedPracticePage } from './SignedPracticePage';
import { mulDivReviewActivity } from '../signedNumbers/units/mulDivReviewQuestions';

export function SignedMulDivReviewPage() {
  return <SignedPracticePage activity={mulDivReviewActivity} titleKey="signedFoundation.mulDivReview.gameName" />;
}

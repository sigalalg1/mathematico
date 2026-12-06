import { SignedPracticePage } from './SignedPracticePage';
import { subtractionActivity } from '../signedNumbers/units/subtractionQuestions';

export function SignedSubtractionPage() {
  return <SignedPracticePage activity={subtractionActivity} titleKey="signedFoundation.subtraction.gameName" />;
}

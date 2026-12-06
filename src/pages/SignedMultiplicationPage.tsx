import { SignedPracticePage } from './SignedPracticePage';
import { multiplicationActivity } from '../signedNumbers/units/multiplicationQuestions';

export function SignedMultiplicationPage() {
  return <SignedPracticePage activity={multiplicationActivity} titleKey="signedFoundation.multiplication.gameName" />;
}

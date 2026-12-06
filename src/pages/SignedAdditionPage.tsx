import { SignedPracticePage } from './SignedPracticePage';
import { additionActivity } from '../signedNumbers/units/additionQuestions';

export function SignedAdditionPage() {
  return <SignedPracticePage activity={additionActivity} titleKey="signedFoundation.addition.gameName" />;
}

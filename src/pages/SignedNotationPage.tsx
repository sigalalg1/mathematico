import { SignedPracticePage } from './SignedPracticePage';
import { notationActivity } from '../signedNumbers/units/notationQuestions';

export function SignedNotationPage() {
  return <SignedPracticePage activity={notationActivity} titleKey="signedFoundation.notation.gameName" />;
}

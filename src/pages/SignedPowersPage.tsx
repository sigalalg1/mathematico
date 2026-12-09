import { SignedPracticePage } from './SignedPracticePage';
import { powersActivity } from '../signedNumbers/units/powersQuestions';

export function SignedPowersPage() {
  return <SignedPracticePage activity={powersActivity} titleKey="signedFoundation.powers.gameName" />;
}

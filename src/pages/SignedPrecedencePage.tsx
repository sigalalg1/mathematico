import { SignedPracticePage } from './SignedPracticePage';
import { precedenceActivity } from '../signedNumbers/units/precedenceQuestions';

export function SignedPrecedencePage() {
  return <SignedPracticePage activity={precedenceActivity} titleKey="signedFoundation.precedence.gameName" />;
}

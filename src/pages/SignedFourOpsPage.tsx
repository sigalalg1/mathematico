import { SignedPracticePage } from './SignedPracticePage';
import { fourOpsActivity } from '../signedNumbers/units/fourOpsQuestions';

export function SignedFourOpsPage() {
  return <SignedPracticePage activity={fourOpsActivity} titleKey="signedFoundation.fourOps.gameName" />;
}

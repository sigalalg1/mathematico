import { SignedPracticePage } from './SignedPracticePage';
import { divisionActivity } from '../signedNumbers/units/divisionQuestions';

export function SignedDivisionPage() {
  return <SignedPracticePage activity={divisionActivity} titleKey="signedFoundation.division.gameName" />;
}

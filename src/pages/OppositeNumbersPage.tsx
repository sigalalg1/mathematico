import { SignedPracticePage } from './SignedPracticePage';
import { oppositeNumbersActivity } from '../signedNumbers/units/oppositeQuestions';

/** Unit 3 practice: opposite numbers as reflections across zero. */
export function OppositeNumbersPage() {
  return <SignedPracticePage activity={oppositeNumbersActivity} titleKey="signedFoundation.opposite.gameName" />;
}

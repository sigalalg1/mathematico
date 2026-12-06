import { SignedPracticePage } from './SignedPracticePage';
import { absoluteValueActivity } from '../signedNumbers/units/absoluteQuestions';

/** Unit 2 practice: absolute value as distance from zero. The id is the original `absoluteValue`, so saved progress stays attached. */
export function AbsoluteValuePage() {
  return <SignedPracticePage activity={absoluteValueActivity} titleKey="signedFoundation.absolute.gameName" />;
}

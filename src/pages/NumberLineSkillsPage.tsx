import { SignedPracticePage } from './SignedPracticePage';
import { numberLineActivity } from '../signedNumbers/units/numberLineQuestions';

/** Unit 1 practice: reading, placing, comparing, ordering and measuring on the number line. */
export function NumberLineSkillsPage() {
  return <SignedPracticePage activity={numberLineActivity} titleKey="signedFoundation.numberLine.gameName" />;
}

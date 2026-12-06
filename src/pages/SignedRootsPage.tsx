import { SignedPracticePage } from './SignedPracticePage';
import { rootsActivity } from '../signedNumbers/units/rootsQuestions';

export function SignedRootsPage() {
  return <SignedPracticePage activity={rootsActivity} titleKey="signedFoundation.roots.gameName" />;
}

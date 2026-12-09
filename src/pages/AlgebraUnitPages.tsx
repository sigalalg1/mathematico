import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { EqualityLesson, PatternsLesson, SubstitutionLesson, VariableLesson, WordsLesson } from '../components/signedNumbers/lessons/AlgebraLessons';
import { equalityActivity } from '../signedNumbers/units/algEqualityQuestions';
import { patternsActivity } from '../signedNumbers/units/algPatternsQuestions';
import { substitutionActivity } from '../signedNumbers/units/algSubstitutionQuestions';
import { variableActivity } from '../signedNumbers/units/algVariableQuestions';
import { wordsActivity } from '../signedNumbers/units/algWordsQuestions';
import './SignedLessonPage.css';

const ALGEBRA_PATH = '/grade/7/algebra';

export type AlgebraLessonMode = 'variable' | 'words' | 'patterns' | 'substitution' | 'equality';

const PRACTICE_PATH: Record<AlgebraLessonMode, string> = {
  variable: `${ALGEBRA_PATH}/variable-meaning`,
  words: `${ALGEBRA_PATH}/words-to-expressions`,
  patterns: `${ALGEBRA_PATH}/number-patterns`,
  substitution: `${ALGEBRA_PATH}/substituting`,
  equality: `${ALGEBRA_PATH}/equal-expressions`,
};

const LESSON = {
  variable: VariableLesson,
  words: WordsLesson,
  patterns: PatternsLesson,
  substitution: SubstitutionLesson,
  equality: EqualityLesson,
} as const;

/** "Learn and understand" for one algebra unit: short interactive steps, then practice. */
export function AlgebraLessonPage({ mode }: { mode: AlgebraLessonMode }) {
  const { t } = useTranslation();
  const key = `algebraUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={ALGEBRA_PATH} backLabel={t('algebraPage.title')}>
      <article className="slesson" data-testid="algebra-lesson" data-mode={mode}>
        <p className="slesson-idea">{t(`${key}.idea`)}</p>
        <Lesson
          toPractice={
            <Link className="btn btn-primary" to={PRACTICE_PATH[mode]} data-testid="lesson-to-practice">
              {t('signedFoundation.lesson.toPractice')}
            </Link>
          }
        />
      </article>
    </PageLayout>
  );
}

const practice = (activity: Parameters<typeof SignedPracticePage>[0]['activity'], name: string) => (
  <SignedPracticePage activity={activity} titleKey={`algebraUnit.${name}.gameName`} backTo={ALGEBRA_PATH} backLabelKey="algebraPage.title" />
);

export const AlgebraVariablePage = () => practice(variableActivity, 'variable');
export const AlgebraWordsPage = () => practice(wordsActivity, 'words');
export const AlgebraPatternsRulesPage = () => practice(patternsActivity, 'patterns');
export const AlgebraSubstitutePage = () => practice(substitutionActivity, 'substitution');
export const AlgebraEqualityPage = () => practice(equalityActivity, 'equality');

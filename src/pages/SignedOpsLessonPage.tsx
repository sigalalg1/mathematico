import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { AdditionLesson } from '../components/signedNumbers/lessons/AdditionLesson';
import { SubtractionLesson } from '../components/signedNumbers/lessons/SubtractionLesson';
import { NotationLesson } from '../components/signedNumbers/lessons/NotationLesson';
import './SignedLessonPage.css';

const SIGNED_NUMBERS_PATH = '/grade/7/signed-numbers';

export type OpsLessonMode = 'addition' | 'subtraction' | 'notation';

const PRACTICE_PATH: Record<OpsLessonMode, string> = {
  addition: `${SIGNED_NUMBERS_PATH}/addition`,
  subtraction: `${SIGNED_NUMBERS_PATH}/subtraction`,
  notation: `${SIGNED_NUMBERS_PATH}/abbreviated-notation`,
};

const LESSON = { addition: AdditionLesson, subtraction: SubtractionLesson, notation: NotationLesson } as const;

/** "Learn and understand" for addition, subtraction and abbreviated notation: a short step-by-step lesson, then practice. */
export function SignedOpsLessonPage({ mode }: { mode: OpsLessonMode }) {
  const { t } = useTranslation();
  const key = `signedFoundation.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={SIGNED_NUMBERS_PATH} backLabel={t('signedNumbersPage.title')}>
      <article className="slesson" data-testid="signed-lesson" data-mode={mode}>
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

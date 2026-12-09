import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { BisectorLesson, LinearLesson, SumLesson, VerticalLesson } from '../components/signedNumbers/lessons/AngleLessons';
import { sumActivity } from '../signedNumbers/units/angleSumQuestions';
import { bisectorActivity } from '../signedNumbers/units/angleBisectorQuestions';
import { linearActivity } from '../signedNumbers/units/angleLinearQuestions';
import { verticalActivity } from '../signedNumbers/units/angleVerticalQuestions';
import { reviewActivity } from '../signedNumbers/units/angleReviewQuestions';
import './SignedLessonPage.css';

const GEOMETRY_PATH = '/grade/7/geometry';

export type AngleLessonMode = 'sum' | 'bis' | 'lin' | 'vert';

const PRACTICE_PATH: Record<AngleLessonMode, string> = {
  sum: `${GEOMETRY_PATH}/angle-sum`,
  bis: `${GEOMETRY_PATH}/angle-bisector`,
  lin: `${GEOMETRY_PATH}/linear-pair`,
  vert: `${GEOMETRY_PATH}/vertical-angles`,
};

const LESSON = { sum: SumLesson, bis: BisectorLesson, lin: LinearLesson, vert: VerticalLesson } as const;

/** "Learn and understand" for one angle-property topic: short interactive steps, then practice. */
export function AngleLessonPage({ mode }: { mode: AngleLessonMode }) {
  const { t } = useTranslation();
  const key = `angleUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={GEOMETRY_PATH} backLabel={t('geometryGrade7Page.title')}>
      <article className="slesson" data-testid="angle-lesson" data-mode={mode}>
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
  <SignedPracticePage activity={activity} titleKey={`angleUnit.${name}.gameName`} backTo={GEOMETRY_PATH} backLabelKey="geometryGrade7Page.title" />
);

export const AngleSumPage = () => practice(sumActivity, 'sum');
export const AngleBisectorPage = () => practice(bisectorActivity, 'bis');
export const AngleLinearPage = () => practice(linearActivity, 'lin');
export const AngleVerticalPage = () => practice(verticalActivity, 'vert');
export const AngleReviewPage = () => practice(reviewActivity, 'review');

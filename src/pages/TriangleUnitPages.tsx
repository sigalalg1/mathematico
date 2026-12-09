import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { EqLesson, IsoLesson, QuadLesson, SumLesson } from '../components/signedNumbers/lessons/TriangleLessons';
import { isolateMath } from '../components/signedNumbers/lessons/isolateMath';
import { eqActivity } from '../signedNumbers/units/triEquilateralQuestions';
import { isoActivity } from '../signedNumbers/units/triIsoscelesQuestions';
import { triSumActivity } from '../signedNumbers/units/triAngleSumQuestions';
import { quadActivity } from '../signedNumbers/units/quadAngleSumQuestions';
import { triReviewActivity } from '../signedNumbers/units/triReviewQuestions';
import './SignedLessonPage.css';

const GEOMETRY_PATH = '/grade/7/geometry';

export type TriangleLessonMode = 'eq' | 'iso' | 'sum' | 'quad';

const PRACTICE_PATH: Record<TriangleLessonMode, string> = {
  eq: `${GEOMETRY_PATH}/equilateral-triangle`,
  iso: `${GEOMETRY_PATH}/isosceles-triangle`,
  sum: `${GEOMETRY_PATH}/triangle-angle-sum`,
  quad: `${GEOMETRY_PATH}/quadrilateral-angle-sum`,
};

const LESSON = { eq: EqLesson, iso: IsoLesson, sum: SumLesson, quad: QuadLesson } as const;

/** "Learn and understand" for one triangle or quadrilateral topic: short interactive steps, then practice. */
export function TriangleLessonPage({ mode }: { mode: TriangleLessonMode }) {
  const { t } = useTranslation();
  const key = `triUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={GEOMETRY_PATH} backLabel={t('geometryGrade7Page.title')}>
      <article className="slesson" data-testid="triangle-lesson" data-mode={mode}>
        <p className="slesson-idea">{isolateMath(t(`${key}.idea`))}</p>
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
  <SignedPracticePage activity={activity} titleKey={`triUnit.${name}.gameName`} backTo={GEOMETRY_PATH} backLabelKey="geometryGrade7Page.title" />
);

export const TriEquilateralPage = () => practice(eqActivity, 'eq');
export const TriIsoscelesPage = () => practice(isoActivity, 'iso');
export const TriAngleSumPage = () => practice(triSumActivity, 'sum');
export const QuadAngleSumPage = () => practice(quadActivity, 'quad');
export const TriReviewPage = () => practice(triReviewActivity, 'review');

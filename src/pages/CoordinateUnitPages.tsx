import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { PerimAreaLesson, QuadrantsLesson, SegmentsLesson } from '../components/signedNumbers/lessons/CoordinateLessons';
import { segmentsActivity } from '../signedNumbers/units/coordSegmentsQuestions';
import { perimAreaActivity } from '../signedNumbers/units/coordPerimAreaQuestions';
import { quadrantsActivity } from '../signedNumbers/units/coordQuadrantsQuestions';
import { readingActivity } from '../signedNumbers/units/coordReadingQuestions';
import './SignedLessonPage.css';

const COORDINATE_PATH = '/grade/7/coordinate-system';

export type CoordinateLessonMode = 'segments' | 'perimArea' | 'quadrants';

const PRACTICE_PATH: Record<CoordinateLessonMode, string> = {
  segments: `${COORDINATE_PATH}/segment-lengths`,
  perimArea: `${COORDINATE_PATH}/perimeter-area`,
  quadrants: `${COORDINATE_PATH}/four-quadrants`,
};

const LESSON = { segments: SegmentsLesson, perimArea: PerimAreaLesson, quadrants: QuadrantsLesson } as const;

/** "Learn and understand" for one coordinate-plane unit: short interactive steps, then practice. */
export function CoordinateLessonPage({ mode }: { mode: CoordinateLessonMode }) {
  const { t } = useTranslation();
  const key = `coordUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={COORDINATE_PATH} backLabel={t('coordinateSystemPage.title')}>
      <article className="slesson" data-testid="coordinate-lesson" data-mode={mode}>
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
  <SignedPracticePage activity={activity} titleKey={`coordUnit.${name}.gameName`} backTo={COORDINATE_PATH} backLabelKey="coordinateSystemPage.title" />
);

export const CoordinateSegmentsPage = () => practice(segmentsActivity, 'seg');
export const CoordinatePerimAreaPage = () => practice(perimAreaActivity, 'pa');
export const CoordinateQuadrantsPage = () => practice(quadrantsActivity, 'quad');
export const CoordinateReadingPage = () => practice(readingActivity, 'read');

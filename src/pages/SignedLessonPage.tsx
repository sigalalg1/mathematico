import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { LessonDemo, type LessonMode } from '../components/signedNumbers/LessonDemo';
import './SignedLessonPage.css';

const SIGNED_NUMBERS_PATH = '/grade/7/signed-numbers';

/** Where each lesson hands over to practice. */
const PRACTICE_PATH: Record<LessonMode, string> = {
  numberLine: `${SIGNED_NUMBERS_PATH}/number-line-skills`,
  absolute: `${SIGNED_NUMBERS_PATH}/distance-from-zero`,
  opposite: `${SIGNED_NUMBERS_PATH}/opposite-numbers`,
};

/**
 * "Learn and understand" for one Signed Numbers unit: a single idea, an
 * interactive demonstration to move around in, and a way to go straight to
 * practice. Short on purpose — a student who already knows the idea should
 * be able to skip it, and nobody is made to repeat it.
 */
export function SignedLessonPage({ mode }: { mode: LessonMode }) {
  const { t } = useTranslation();
  const key = `signedFoundation.lesson.${mode}`;
  const practice = PRACTICE_PATH[mode];

  return (
    <PageLayout
      title={t(`${key}.gameName`)}
      context={t('grades.7')}
      backTo={SIGNED_NUMBERS_PATH}
      backLabel={t('signedNumbersPage.title')}
    >
      <article className="slesson" data-testid="signed-lesson" data-mode={mode}>
        <p className="slesson-idea">{t(`${key}.idea`)}</p>
        <p className="slesson-try">{t(`${key}.try`)}</p>
        <LessonDemo mode={mode} />
        <p className="slesson-takeaway">{t(`${key}.takeaway`)}</p>
        <div className="slesson-actions">
          <Link className="btn btn-primary" to={practice} data-testid="lesson-to-practice">
            {t('signedFoundation.lesson.toPractice')}
          </Link>
          <Link className="btn btn-secondary" to={SIGNED_NUMBERS_PATH}>
            {t('signedFoundation.lesson.backToUnits')}
          </Link>
        </div>
      </article>
    </PageLayout>
  );
}

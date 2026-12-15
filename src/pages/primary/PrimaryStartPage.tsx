import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { Mascot } from '../../components/primary/Mascot';
import { ArrowIcon } from '../../components/primary/PrimaryIcons';
import { getGrades } from '../../data/grades';
import './PrimaryStartPage.css';

/**
 * "Start practising" entry path of the primary app: pick a grade (then a topic
 * on /grade/:id). Lists only grades that actually have content.
 */
export function PrimaryStartPage() {
  const { t } = useTranslation();
  const enabledGrades = getGrades().filter((grade) => grade.enabled);

  return (
    <PageLayout
      title={t('primary.start.title')}
      subtitle={t('primary.start.subtitle')}
      backTo="/home"
      backLabel={t('primary.nav.home')}
      titleAccent={<Mascot pose="happy" className="cx-title-mascot" />}
    >
      <section className="section" aria-labelledby="home-grades">
        <h2 className="section-label" id="home-grades">
          {t('primary.start.chooseGrade')}
        </h2>
        <div className="cx-grade-grid">
          {enabledGrades.map((grade, index) => (
            <Link key={grade.id} className={`cx-grade-tile cx-grade-tone-${index % 3}`} to={`/grade/${grade.id}`}>
              <span className="cx-grade-letter" aria-hidden="true">
                {t(`primary.start.gradeLetters.${grade.id}`)}
              </span>
              <span className="cx-grade-name">{t(`grades.${grade.id}`)}</span>
              <ArrowIcon className="cx-arrow cx-grade-arrow" />
            </Link>
          ))}
        </div>
      </section>
    </PageLayout>
  );
}

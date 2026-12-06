import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import { LIBRARY_SECTIONS } from '../../../../geometry4/units/concepts/concepts';
import { AngleDemo, DiagonalDemo, ExtendDemo, LinesDemo, MeasureDemo, NamesDemo, PointDemo, PolygonQuizDemo, RotateDemo, TriangleDemo, VertexSideDemo } from './ConceptDemos';
import { nonExampleScene } from './lessonScenes';
import './concepts.css';

const ORDER = LIBRARY_SECTIONS.flatMap((s) => s.concepts);

/** The interactive demonstration that belongs to a concept (every concept has one). */
function demoFor(id: string): ReactNode {
  switch (id) {
    case 'point':
      return <PointDemo />;
    case 'line':
    case 'segment':
    case 'ray':
      return <ExtendDemo initial={id} />;
    case 'vertex':
      return <VertexSideDemo initial="vertices" />;
    case 'side':
      return <VertexSideDemo initial="sides" />;
    case 'angle':
      return <AngleDemo initial={60} showParts />;
    case 'rightAngle':
      return <RotateDemo />;
    case 'acuteAngle':
      return <AngleDemo initial={45} />;
    case 'obtuseAngle':
      return <AngleDemo initial={135} />;
    case 'parallel':
    case 'perpendicular':
    case 'intersecting':
      return <LinesDemo initial={id} />;
    case 'polygon':
      return <PolygonQuizDemo />;
    case 'diagonal':
      return <DiagonalDemo />;
    case 'perimeter':
    case 'area':
      return <MeasureDemo initial={id} />;
    case 'polygonNames':
      return <NamesDemo />;
    case 'triangleNames':
      return <TriangleDemo />;
    default:
      return null;
  }
}

/** The concept library: pick a concept, read its definition, play with its demo, compare with a non-example. */
export function ConceptLibrary() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(ORDER[0]);
  const cardRef = useRef<HTMLElement>(null);
  const index = ORDER.indexOf(current);

  const choose = (id: string) => {
    setCurrent(id);
    const card = cardRef.current;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const non = nonExampleScene(current);

  return (
    <div className="c1-library" data-testid="c1-library">
      <p className="c1-intro">{t('geometry4.concepts.lesson.intro')}</p>
      <nav className="c1-picker" aria-label={t('geometry4.concepts.lesson.pick')}>
        {LIBRARY_SECTIONS.map((section) => (
          <div key={section.id}>
            <h2 className="c1-section-title">{t(`geometry4.concepts.lesson.section.${section.id}`)}</h2>
            <div className="c1-chips">
              {section.concepts.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`c1-concept-chip${id === current ? ' is-current' : ''}`}
                  aria-pressed={id === current}
                  data-testid={`c1-chip-${id}`}
                  onClick={() => choose(id)}
                >
                  {t(`geometry4.concepts.concept.${id}.name`)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <article className="c1-card" key={current} ref={cardRef} data-testid="c1-card" data-concept={current}>
        <header className="c1-card-head">
          <h2 className="c1-card-title" data-testid="c1-card-title">{t(`geometry4.concepts.concept.${current}.name`)}</h2>
          <p className="c1-position">{t('geometry4.concepts.lesson.position', { current: index + 1, total: ORDER.length })}</p>
        </header>
        <p className="c1-label">{t('geometry4.concepts.lesson.whatIs')}</p>
        <p className="c1-text" data-testid="c1-definition">{t(`geometry4.concepts.concept.${current}.def`)}</p>
        {demoFor(current)}
        <p className="c1-label">{t('geometry4.concepts.lesson.example')}</p>
        <p className="c1-text" data-testid="c1-example">{t(`geometry4.concepts.lesson.c.${current}.example`)}</p>
        {non && (
          <div className="c1-not" data-testid="c1-nonexample">
            <p className="c1-label">{t('geometry4.concepts.lesson.notThis')}</p>
            <GeoCanvas scene={non} label={t('geometry4.concepts.lesson.nonAlt')} />
            <p className="c1-text">{t(`geometry4.concepts.lesson.c.${current}.non`)}</p>
          </div>
        )}
      </article>

      <div className="c1-nav">
        <button type="button" className="geo4-secondary" data-testid="c1-prev" disabled={index === 0} onClick={() => choose(ORDER[index - 1])}>
          {t('geometry4.concepts.lesson.prev')}
        </button>
        {index === ORDER.length - 1 ? (
          <Link className="geo4-primary geo4-link-button" to="/grade/4/geometry/concepts" data-testid="c1-practice">
            {t('geometry4.concepts.lesson.toPractice')}
          </Link>
        ) : (
          <button type="button" className="geo4-primary" data-testid="c1-next" onClick={() => choose(ORDER[index + 1])}>
            {t('geometry4.concepts.lesson.next')}
          </button>
        )}
      </div>
    </div>
  );
}

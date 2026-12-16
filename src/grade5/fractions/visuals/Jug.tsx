import { useTranslation } from 'react-i18next';
import { Stacked } from './Stacked';

interface JugProps {
  parts: number;
  level: number;
  testId?: string;
}

/** A measuring jug holding one litre, marked in `parts` equal parts and filled up to `level` of them. */
export function Jug({ parts, level, testId = 'g5-jug' }: JugProps) {
  const { t } = useTranslation();
  const top = 8;
  const bottom = 132;
  const unit = (bottom - top) / parts;
  const fillTop = bottom - level * unit;
  return (
    <svg className="g5-jug" viewBox="0 0 96 148" role="img" aria-label={t('grade5Fractions.common.visual.jug', { level, parts })} data-testid={testId} data-parts={parts} data-level={level}>
      <rect x={20} y={top} width={44} height={bottom - top} rx={3} className="g5-jug-body" />
      <rect x={20} y={fillTop} width={44} height={bottom - fillTop} className="g5-jug-fill" />
      {Array.from({ length: parts - 1 }, (_, index) => {
        const y = bottom - (index + 1) * unit;
        return <line key={index} x1={20} x2={index + 1 === level ? 70 : 34} y1={y} y2={y} className="g5-jug-tick" />;
      })}
      <rect x={20} y={top} width={44} height={bottom - top} rx={3} className="g5-jug-frame" />
      <path d="M64 24 h10 a6 6 0 0 1 6 6 v20 a6 6 0 0 1 -6 6 h-10" className="g5-jug-handle" />
      {level > 0 && level < parts && (
        <foreignObject x={66} y={Math.max(0, fillTop - 14)} width={30} height={34}>
          <div className="g5-jug-label">
            <Stacked n={level} d={parts} size="sm" />
          </div>
        </foreignObject>
      )}
    </svg>
  );
}
